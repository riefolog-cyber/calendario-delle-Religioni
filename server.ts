import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import Database from 'better-sqlite3';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

// -------------------------------------------------------------
// Server-side SQLite + in-memory cache + in-flight deduplication
// -------------------------------------------------------------
const memoryCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<unknown>>();

let selectStmt: { get: (key: string) => Record<string, unknown> | undefined } | null = null;
let upsertStmt: { run: (key: string, payload: string, createdAt: number) => void } | null = null;

try {
  const dataDir = path.resolve(process.cwd(), '.data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const sqlite = new Database(path.join(dataDir, 'edureligioni.db'));
  sqlite.pragma('journal_mode = WAL');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS ai_cache (
      cache_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
  selectStmt = sqlite.prepare('SELECT payload FROM ai_cache WHERE cache_key = ?');
  upsertStmt = sqlite.prepare(
    'INSERT OR REPLACE INTO ai_cache (cache_key, payload, created_at) VALUES (?, ?, ?)'
  );
} catch (err) {
  console.warn('[EduReligioni] SQLite cache unavailable, using memory cache:', err);
}

function getCachedPayload<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem) {
    try {
      return JSON.parse(mem) as T;
    } catch {
      memoryCache.delete(key);
    }
  }
  if (selectStmt) {
    try {
      const row = selectStmt.get(key);
      if (row && typeof row.payload === 'string') {
        memoryCache.set(key, row.payload);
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
    memoryCache.set(key, serialized);
    if (upsertStmt) {
      upsertStmt.run(key, serialized, Date.now());
    }
  } catch {
    // Ignore write failure
  }
}

// -------------------------------------------------------------
// Payload validation before caching
// -------------------------------------------------------------
function isValidQuiz(quiz: unknown): boolean {
  if (!quiz || typeof quiz !== 'object') return false;
  const q = quiz as Record<string, unknown>;
  if (typeof q.domanda !== 'string' || !q.domanda.trim()) return false;
  if (!Array.isArray(q.opzioni) || q.opzioni.length < 2) return false;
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
    typeof d.collegamento === 'string' &&
    typeof d.domanda === 'string' &&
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
    typeof cit?.autore === 'string' &&
    typeof cit?.tradizione === 'string' &&
    typeof d.domanda === 'string' &&
    isValidQuiz(d.quiz)
  );
}

// -------------------------------------------------------------
// Gemini API client (server-side only)
// -------------------------------------------------------------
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

const MODEL_TIMEOUT_MS = 10000;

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

async function generateStructuredJson(prompt: string, schema: Record<string, unknown>): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY non configurata sul server.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MODEL_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
      MODEL_TIMEOUT_MS,
      PRIMARY_MODEL
    );
    return cleanAndParseJson(response.text);
  } catch (primaryErr) {
    console.warn(`[EduReligioni] ${PRIMARY_MODEL} fallback triggered:`, primaryErr);
    const fallbackResponse = await withTimeout(
      ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
      MODEL_TIMEOUT_MS,
      FALLBACK_MODEL
    );
    return cleanAndParseJson(fallbackResponse.text);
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

function normalizeServerError(err: unknown, defaultMessage: string): { status: number; message: string } {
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

// -------------------------------------------------------------
// Express server setup
// -------------------------------------------------------------
async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/holiday-insight', async (req: Request, res: Response) => {
    const holidayName = sanitizeInput(req.body?.holidayName, 120);
    const religion = sanitizeInput(req.body?.religion, 80);
    const forceRefresh = req.body?.forceRefresh === true;

    if (!holidayName || !religion) {
      res.status(400).json({ error: 'Parametri holidayName e religion obbligatori.' });
      return;
    }

    const cacheKey = `holiday:${holidayName.toLowerCase()}:${religion.toLowerCase()}`;

    const prompt = `Sei un docente universitario di storia delle religioni che sta preparando una scheda didattica approfondita per la festività "${holidayName}" (${religion}).
La scheda è destinata a studenti di una scuola secondaria di secondo grado. Sii chiaro, coinvolgente, storicamente accurato e offri dettagli ricchi ma accessibili. Sviluppa il contesto storico, il significato teologico o spirituale, l'analisi dei simboli e delle pratiche, e crea collegamenti interdisciplinari stimolanti. Includi un breve quiz a risposta multipla (4 opzioni, indice rispostaCorretta da 0 a 3) per verificare la comprensione.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        significato: {
          type: Type.STRING,
          description: 'Il significato storico e spirituale della festività (3-4 paragrafi ben separati da newline).',
        },
        pratiche: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Almeno 4 pratiche, simboli e tradizioni dettagliate con il loro significato.',
        },
        collegamento: {
          type: Type.STRING,
          description: 'Collegamento interdisciplinare con arte, letteratura, filosofia o storia.',
        },
        domanda: {
          type: Type.STRING,
          description: 'Domanda stimolante per il dibattito in classe.',
        },
        quiz: {
          type: Type.OBJECT,
          properties: {
            domanda: { type: Type.STRING },
            opzioni: { type: Type.ARRAY, items: { type: Type.STRING } },
            rispostaCorretta: { type: Type.INTEGER },
            spiegazione: { type: Type.STRING },
          },
          required: ['domanda', 'opzioni', 'rispostaCorretta', 'spiegazione'],
        },
      },
      required: ['significato', 'pratiche', 'collegamento', 'domanda', 'quiz'],
    };

    try {
      const result = await getOrGenerate(
        cacheKey,
        forceRefresh,
        isValidHolidayInsight,
        () => generateStructuredJson(prompt, schema)
      );
      res.json(result);
    } catch (err: unknown) {
      console.error('[EduReligioni] /api/holiday-insight error:', err);
      const { status, message } = normalizeServerError(
        err,
        'Errore nella generazione della scheda didattica.'
      );
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/daily-reflection', async (req: Request, res: Response) => {
    const dateStr = sanitizeInput(req.body?.dateStr, 60);
    const theme = sanitizeInput(req.body?.theme, 120);
    const tradition = sanitizeInput(req.body?.tradition, 120);
    const forceRefresh = req.body?.forceRefresh === true;

    if (!dateStr || !theme || !tradition) {
      res.status(400).json({ error: 'Parametri dateStr, theme e tradition obbligatori.' });
      return;
    }

    const cacheKey = `daily:${dateStr.toLowerCase()}:${theme.toLowerCase()}`;

    const prompt = `Sei un esperto di dialogo interreligioso e un docente di storia delle religioni. La data selezionata è ${dateStr}.
Fornisci uno "Spunto di Riflessione Quotidiana" per studenti di scuola secondaria:
1. Tema centrale: "${theme}".
2. Prospettiva principale da cui attingere: "${tradition}".
3. Prospettiva secondaria: metti in dialogo con un'altra tradizione religiosa o filosofica per trovare un punto in comune.
Includi una citazione autentica, una domanda aperta per la classe e un quiz a risposta multipla (4 opzioni, indice rispostaCorretta da 0 a 3) sul tema.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        tema: { type: Type.STRING },
        riflessione: { type: Type.STRING },
        citazione: {
          type: Type.OBJECT,
          properties: {
            testo: { type: Type.STRING },
            autore: { type: Type.STRING },
            tradizione: { type: Type.STRING },
          },
          required: ['testo', 'autore', 'tradizione'],
        },
        domanda: { type: Type.STRING },
        quiz: {
          type: Type.OBJECT,
          properties: {
            domanda: { type: Type.STRING },
            opzioni: { type: Type.ARRAY, items: { type: Type.STRING } },
            rispostaCorretta: { type: Type.INTEGER },
            spiegazione: { type: Type.STRING },
          },
          required: ['domanda', 'opzioni', 'rispostaCorretta', 'spiegazione'],
        },
      },
      required: ['tema', 'riflessione', 'citazione', 'domanda', 'quiz'],
    };

    try {
      const result = await getOrGenerate(
        cacheKey,
        forceRefresh,
        isValidDailyReflection,
        () => generateStructuredJson(prompt, schema)
      );
      res.json(result);
    } catch (err: unknown) {
      console.error('[EduReligioni] /api/daily-reflection error:', err);
      const { status, message } = normalizeServerError(
        err,
        'Errore nella generazione della riflessione quotidiana.'
      );
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[EduReligioni] Server active on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[EduReligioni] Fatal startup error:', err);
  process.exit(1);
});
