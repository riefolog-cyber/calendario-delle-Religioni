import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import Database from 'better-sqlite3';
import { GoogleGenAI } from '@google/genai';
import { RELIGIONS, isKnownHoliday } from './src/data/holidays.ts';
import {
  isValidIsoDate,
  getDailyCurriculumForDate,
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
} from './src/data/dailyCurriculum.ts';

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const MODEL_TIMEOUT_MS = 25000;
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_CACHE_ROWS = 800;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 45;
const REFRESH_LIMIT_WINDOW_MS = 5 * 60_000;
const REFRESH_LIMIT_MAX_REQUESTS = 6;

const ALLOWED_RELIGIONS = new Set<string>(RELIGIONS);

// -------------------------------------------------------------
// Server-side SQLite + bounded memory cache + in-flight dedup
// -------------------------------------------------------------
const memoryCache = new Map<string, { payload: string; createdAt: number }>();
const inFlightRequests = new Map<string, Promise<unknown>>();

let sqliteDb: { close: () => void } | null = null;
let selectStmt: { get: (key: string) => Record<string, unknown> | undefined } | null = null;
let upsertStmt: { run: (key: string, payload: string, createdAt: number) => void } | null = null;
let pruneStmt: { run: (maxRows: number) => void } | null = null;

try {
  const dataDir = path.resolve(process.cwd(), '.data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const sqlite = new Database(path.join(dataDir, 'edureligioni.db'));
  sqliteDb = sqlite;
  sqlite.pragma('journal_mode = WAL');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS ai_cache (
      cache_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_cache_created_at ON ai_cache(created_at DESC);
  `);
  selectStmt = sqlite.prepare('SELECT payload, created_at FROM ai_cache WHERE cache_key = ?');
  upsertStmt = sqlite.prepare(
    'INSERT OR REPLACE INTO ai_cache (cache_key, payload, created_at) VALUES (?, ?, ?)'
  );
  pruneStmt = sqlite.prepare(`
    DELETE FROM ai_cache
    WHERE cache_key NOT IN (
      SELECT cache_key FROM ai_cache ORDER BY created_at DESC LIMIT ?
    )
  `);
} catch (err) {
  console.warn('[EduReligioni] SQLite cache unavailable, using memory cache:', err);
}

function getCachedPayload<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (now - mem.createdAt > CACHE_TTL_MS) {
      memoryCache.delete(key);
    } else {
      try {
        return JSON.parse(mem.payload) as T;
      } catch {
        memoryCache.delete(key);
      }
    }
  }
  if (selectStmt) {
    try {
      const row = selectStmt.get(key);
      const createdAt = typeof row?.created_at === 'number' ? row.created_at : 0;
      if (row && typeof row.payload === 'string' && now - createdAt <= CACHE_TTL_MS) {
        if (memoryCache.size >= MAX_CACHE_ROWS) {
          const oldestKey = memoryCache.keys().next().value;
          if (oldestKey) memoryCache.delete(oldestKey);
        }
        memoryCache.set(key, { payload: row.payload, createdAt });
        return JSON.parse(row.payload) as T;
      }
    } catch {
      // Ignore read failure
    }
  }
  return null;
}

function setCachedPayload(key: string, data: unknown): void {
  try {
    const serialized = JSON.stringify(data);
    const now = Date.now();
    if (memoryCache.size >= MAX_CACHE_ROWS) {
      const oldestKey = memoryCache.keys().next().value;
      if (oldestKey) memoryCache.delete(oldestKey);
    }
    memoryCache.set(key, { payload: serialized, createdAt: now });
    if (upsertStmt) {
      upsertStmt.run(key, serialized, now);
      pruneStmt?.run(MAX_CACHE_ROWS);
    }
  } catch {
    // Ignore write failure
  }
}

// -------------------------------------------------------------
// Sliding-window rate limiters + same-origin guard for /api/*
// -------------------------------------------------------------
const ipBuckets = new Map<string, number[]>();
const refreshBuckets = new Map<string, number[]>();

function checkSlidingWindow(
  buckets: Map<string, number[]>,
  ip: string,
  windowMs: number,
  maxRequests: number
): number | null {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (buckets.get(ip) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    buckets.set(ip, timestamps);
    return Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
  }

  timestamps.push(now);
  buckets.set(ip, timestamps);

  if (buckets.size > 1000) {
    for (const [key, list] of buckets.entries()) {
      if (list.length === 0 || list[list.length - 1] <= windowStart) {
        buckets.delete(key);
      }
    }
  }

  return null;
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const retryAfter = checkSlidingWindow(
    ipBuckets,
    ip,
    RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX_REQUESTS
  );
  if (retryAfter !== null) {
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: 'Troppe richieste ravvicinate. Attendi qualche secondo prima di riprovare.',
    });
    return;
  }

  if (req.body && typeof req.body === 'object' && req.body.forceRefresh === true) {
    const refreshRetryAfter = checkSlidingWindow(
      refreshBuckets,
      ip,
      REFRESH_LIMIT_WINDOW_MS,
      REFRESH_LIMIT_MAX_REQUESTS
    );
    if (refreshRetryAfter !== null) {
      res.setHeader('Retry-After', String(refreshRetryAfter));
      res.status(429).json({
        error: 'Troppi aggiornamenti forzati in poco tempo. Riprova tra qualche minuto.',
      });
      return;
    }
  }

  next();
}

function verifySameOriginPost(req: Request, res: Response, next: NextFunction): void {
  if (req.method !== 'POST') {
    next();
    return;
  }

  if (!req.is('application/json')) {
    res.status(415).json({ error: 'Content-Type deve essere application/json.' });
    return;
  }

  const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim()
    .toLowerCase();

  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (rawHost && originHost !== rawHost) {
        res.status(403).json({ error: 'Origine della richiesta non consentita.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origine della richiesta non valida.' });
      return;
    }
  } else if (req.headers.referer) {
    try {
      const refererHost = new URL(req.headers.referer).host.toLowerCase();
      if (rawHost && refererHost !== rawHost) {
        res.status(403).json({ error: 'Referer della richiesta non consentito.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Referer della richiesta non valido.' });
      return;
    }
  }

  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite === 'cross-site') {
    res.status(403).json({ error: 'Richiesta cross-site non consentita.' });
    return;
  }

  next();
}

function formatSafeErrorLog(err: unknown): string {
  if (err instanceof Error) {
    const cleanMsg = err.message.replace(/[\r\n]+/g, ' ').slice(0, 240);
    return `${err.name}: ${cleanMsg}`;
  }
  return String(err).replace(/[\r\n]+/g, ' ').slice(0, 240);
}

// -------------------------------------------------------------
// Payload validation before caching
// -------------------------------------------------------------
function isValidQuiz(quiz: unknown): boolean {
  if (!quiz || typeof quiz !== 'object') return false;
  const q = quiz as Record<string, unknown>;
  if (typeof q.domanda !== 'string' || !q.domanda.trim()) return false;
  if (!Array.isArray(q.opzioni) || q.opzioni.length < 2) return false;
  if (!q.opzioni.every((o) => typeof o === 'string' && o.trim().length > 0)) return false;
  if (
    typeof q.rispostaCorretta !== 'number' ||
    !Number.isInteger(q.rispostaCorretta) ||
    q.rispostaCorretta < 0 ||
    q.rispostaCorretta >= q.opzioni.length
  ) {
    return false;
  }
  return typeof q.spiegazione === 'string' && q.spiegazione.trim().length > 0;
}

function isValidHolidayInsight(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.significato === 'string' &&
    d.significato.trim().length > 0 &&
    Array.isArray(d.pratiche) &&
    d.pratiche.length > 0 &&
    d.pratiche.every((p) => typeof p === 'string' && p.trim().length > 0) &&
    typeof d.collegamento === 'string' &&
    d.collegamento.trim().length > 0 &&
    typeof d.domanda === 'string' &&
    d.domanda.trim().length > 0 &&
    isValidQuiz(d.quiz)
  );
}

function isValidDailyReflection(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  const cit = d.citazione as Record<string, unknown> | undefined;
  return (
    typeof d.tema === 'string' &&
    d.tema.trim().length > 0 &&
    typeof d.riflessione === 'string' &&
    d.riflessione.trim().length > 0 &&
    Boolean(cit) &&
    typeof cit?.testo === 'string' &&
    cit.testo.trim().length > 0 &&
    typeof cit?.autore === 'string' &&
    cit.autore.trim().length > 0 &&
    typeof cit?.tradizione === 'string' &&
    cit.tradizione.trim().length > 0 &&
    typeof d.domanda === 'string' &&
    d.domanda.trim().length > 0 &&
    isValidQuiz(d.quiz)
  );
}

// -------------------------------------------------------------
// Gemini Interactions API client (server-side only, low-latency)
// -------------------------------------------------------------
let cachedAiClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY non configurata sul server.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  if (cachedAiClient && cachedAiClient.apiKey === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MODEL_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedAiClient = { apiKey, client };
  return client;
}

function cleanAndParseJson(text: string | undefined): unknown {
  if (!text) {
    throw new Error('Risposta vuota dal servizio AI.');
  }
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout (${ms}ms) durante ${label}`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const PEDAGOGICAL_SYSTEM_INSTRUCTION =
  'Sei un docente universitario di storia delle religioni e dialogo interculturale. Scrivi sempre in italiano impeccabile, inclusivo, storicamente rigoroso ma sintetico, adatto a studenti e docenti della scuola secondaria di secondo grado.';

async function generateStructuredJson(
  prompt: string,
  schema: Record<string, unknown>
): Promise<unknown> {
  const ai = getGeminiClient();

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: PRIMARY_MODEL,
        input: prompt,
        system_instruction: PEDAGOGICAL_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
      MODEL_TIMEOUT_MS,
      PRIMARY_MODEL
    );
    return cleanAndParseJson(interaction.output_text);
  } catch (primaryErr) {
    console.warn(`[EduReligioni] ${PRIMARY_MODEL} fallback triggered:`, formatSafeErrorLog(primaryErr));
    const fallbackInteraction = await withTimeout(
      ai.interactions.create({
        model: FALLBACK_MODEL,
        input: prompt,
        system_instruction: PEDAGOGICAL_SYSTEM_INSTRUCTION,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
      MODEL_TIMEOUT_MS,
      FALLBACK_MODEL
    );
    return cleanAndParseJson(fallbackInteraction.output_text);
  }
}

async function getOrGenerate(
  cacheKey: string,
  forceRefresh: boolean,
  validator: (data: unknown) => boolean,
  generator: () => Promise<unknown>
): Promise<{ data: unknown; cached: boolean }> {
  if (!forceRefresh) {
    const cached = getCachedPayload(cacheKey);
    if (cached && validator(cached)) {
      return { data: cached, cached: true };
    }
  }

  const existingPromise = inFlightRequests.get(cacheKey);
  if (existingPromise) {
    const data = await existingPromise;
    return { data, cached: false };
  }

  const promise = (async () => {
    const data = await generator();
    if (!validator(data)) {
      throw new Error('La risposta AI non rispetta lo schema atteso.');
    }
    setCachedPayload(cacheKey, data);
    return data;
  })();

  inFlightRequests.set(cacheKey, promise);
  try {
    const data = await promise;
    return { data, cached: false };
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

function sanitizeInput(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeServerError(
  err: unknown,
  defaultMessage: string
): { status: number; message: string } {
  const explicitStatus = (err as { statusCode?: number })?.statusCode;
  const rawMessage = err instanceof Error ? err.message : '';

  if (explicitStatus === 503) {
    return {
      status: 503,
      message: 'Servizio AI non ancora configurato sul server. Attivata la scheda integrata.',
    };
  }
  if (/timeout/i.test(rawMessage)) {
    return {
      status: 504,
      message: 'Il servizio AI sta impiegando più tempo del previsto. Riprova tra qualche istante.',
    };
  }
  if (/503|UNAVAILABLE|RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
    return {
      status: 503,
      message: 'Servizio AI temporaneamente sovraccarico. Riprova tra qualche istante.',
    };
  }
  return {
    status: explicitStatus || 502,
    message: defaultMessage,
  };
}

const HOLIDAY_INSIGHT_SCHEMA = {
  type: 'object',
  properties: {
    significato: {
      type: 'string',
      description:
        'Il significato storico e spirituale della festività (3-4 paragrafi ben separati da newline).',
    },
    pratiche: {
      type: 'array',
      items: { type: 'string' },
      description: 'Almeno 4 pratiche, simboli e tradizioni dettagliate con il loro significato.',
    },
    collegamento: {
      type: 'string',
      description: 'Collegamento interdisciplinare con arte, letteratura, filosofia o storia.',
    },
    domanda: {
      type: 'string',
      description: 'Domanda stimolante per il dibattito in classe.',
    },
    quiz: {
      type: 'object',
      properties: {
        domanda: { type: 'string' },
        opzioni: { type: 'array', items: { type: 'string' } },
        rispostaCorretta: { type: 'integer' },
        spiegazione: { type: 'string' },
      },
      required: ['domanda', 'opzioni', 'rispostaCorretta', 'spiegazione'],
    },
  },
  required: ['significato', 'pratiche', 'collegamento', 'domanda', 'quiz'],
};

const DAILY_REFLECTION_SCHEMA = {
  type: 'object',
  properties: {
    tema: { type: 'string' },
    riflessione: { type: 'string' },
    citazione: {
      type: 'object',
      properties: {
        testo: { type: 'string' },
        autore: { type: 'string' },
        tradizione: { type: 'string' },
      },
      required: ['testo', 'autore', 'tradizione'],
    },
    domanda: { type: 'string' },
    quiz: {
      type: 'object',
      properties: {
        domanda: { type: 'string' },
        opzioni: { type: 'array', items: { type: 'string' } },
        rispostaCorretta: { type: 'integer' },
        spiegazione: { type: 'string' },
      },
      required: ['domanda', 'opzioni', 'rispostaCorretta', 'spiegazione'],
    },
  },
  required: ['tema', 'riflessione', 'citazione', 'domanda', 'quiz'],
};

// -------------------------------------------------------------
// Express server setup
// -------------------------------------------------------------
export async function createApp(options: { attachFrontend?: boolean } = {}) {
  const { attachFrontend = true } = options;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://lh3.googleusercontent.com; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com wss://*.firebaseio.com; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self'"
      );
    }
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  // Graceful malformed JSON & oversized payload error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Formato della richiesta JSON non valido.' });
        return;
      }
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Dimensione della richiesta superiore al limite consentito.' });
        return;
      }
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post(
    '/api/holiday-insight',
    verifySameOriginPost,
    apiRateLimiter,
    async (req: Request, res: Response) => {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Corpo della richiesta JSON non valido.' });
        return;
      }

      const holidayName = sanitizeInput(req.body.holidayName, 120);
      const religion = sanitizeInput(req.body.religion, 80);
      const forceRefresh = req.body.forceRefresh === true;

      if (!holidayName || !religion) {
        res.status(400).json({ error: 'Parametri holidayName e religion obbligatori.' });
        return;
      }

      if (!ALLOWED_RELIGIONS.has(religion) || !isKnownHoliday(holidayName, religion)) {
        res.status(400).json({ error: 'Festività o tradizione religiosa non presente nel calendario.' });
        return;
      }

      const cacheKey = `holiday:${holidayName.toLowerCase()}:${religion.toLowerCase()}`;

      const prompt = `Prepara una scheda didattica approfondita per la festività "${holidayName}" (${religion}).
Sviluppa contesto storico, significato teologico o spirituale, simboli e pratiche rituali, collegamenti interdisciplinari con arte/letteratura/filosofia/storia, una domanda aperta per il dibattito in classe e un breve quiz a risposta multipla (4 opzioni, indice rispostaCorretta da 0 a 3).`;

      try {
        const result = await getOrGenerate(
          cacheKey,
          forceRefresh,
          isValidHolidayInsight,
          () => generateStructuredJson(prompt, HOLIDAY_INSIGHT_SCHEMA)
        );
        res.json(result);
      } catch (err: unknown) {
        console.error('[EduReligioni] /api/holiday-insight error:', formatSafeErrorLog(err));
        const { status, message } = normalizeServerError(
          err,
          'Errore nella generazione della scheda didattica.'
        );
        res.status(status).json({ error: message });
      }
    }
  );

  app.post(
    '/api/daily-reflection',
    verifySameOriginPost,
    apiRateLimiter,
    async (req: Request, res: Response) => {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Corpo della richiesta JSON non valido.' });
        return;
      }

      const dateKey = sanitizeInput(req.body.dateKey, 10);
      const forceRefresh = req.body.forceRefresh === true;

      if (!isValidIsoDate(dateKey)) {
        res.status(400).json({
          error: `Parametro dateKey non valido (formato atteso YYYY-MM-DD, anni ${MIN_CALENDAR_YEAR}–${MAX_CALENDAR_YEAR}).`,
        });
        return;
      }

      // Compute deterministic curriculum theme & tradition on the server to prevent prompt injection
      const { dateLabel, theme, tradition } = getDailyCurriculumForDate(dateKey);
      const cacheKey = `daily:v2:${dateKey}`;

      const prompt = `La data selezionata è ${dateLabel}. Prepara uno "Spunto di Riflessione Quotidiana" interreligioso per la classe:
1. Tema centrale: "${theme}".
2. Prospettiva principale: "${tradition}".
3. Metti in dialogo il tema con una seconda tradizione religiosa o filosofica evidenziando punti di incontro.
Includi una citazione autentica (autore e tradizione), una domanda aperta per la classe e un quiz a risposta multipla (4 opzioni, indice rispostaCorretta da 0 a 3).`;

      try {
        const result = await getOrGenerate(
          cacheKey,
          forceRefresh,
          isValidDailyReflection,
          () => generateStructuredJson(prompt, DAILY_REFLECTION_SCHEMA)
        );
        res.json(result);
      } catch (err: unknown) {
        console.error('[EduReligioni] /api/daily-reflection error:', formatSafeErrorLog(err));
        const { status, message } = normalizeServerError(
          err,
          'Errore nella generazione della riflessione quotidiana.'
        );
        res.status(status).json({ error: message });
      }
    }
  );

  // Explicit JSON 404 for unknown /api/* endpoints (never fall through to SPA HTML)
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API non trovato.' });
  });

  if (attachFrontend) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true })
      );
      app.use(express.static(distDir, { maxAge: 0 }));
      app.get('*', (_req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Final catch-all error handler (never expose internal stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[EduReligioni] Unhandled server error:', formatSafeErrorLog(err));
    if (res.headersSent) return;
    res.status(500).json({ error: 'Errore interno del server.' });
  });

  return app;
}

async function startServer() {
  const app = await createApp({ attachFrontend: true });
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[EduReligioni] Server active on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    const forceTimer = setTimeout(() => process.exit(0), 3000);
    forceTimer.unref();
    server.close(() => {
      try {
        sqliteDb?.close();
      } catch {
        // Ignore
      }
      process.exit(0);
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

const isMainModule =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  startServer().catch((err) => {
    console.error('[EduReligioni] Fatal startup error:', err);
    process.exit(1);
  });
}
