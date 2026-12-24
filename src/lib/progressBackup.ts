import { isValidIsoDate } from '../data/dailyCurriculum.ts';

export const MAX_NOTE_LENGTH = 4000;
export const MAX_BACKUP_BYTES = 512 * 1024;
export const MAX_QUIZ_KEYS = 600;
export const MAX_QUIZ_STAT_COUNT = 10_000;

export interface QuizStats {
  answered: number;
  correct: number;
  completedKeys: string[];
}

export interface ProgressState {
  exploredDates: string[]; // 'yyyy-MM-dd'
  quizStats: QuizStats;
  notes: Record<string, string>; // dateKey -> note
}

export interface BackupImportResult {
  ok: boolean;
  importedNotes: number;
  importedDates: number;
  importedQuizzes: number;
  error?: string;
}

export const DEFAULT_PROGRESS_STATE: ProgressState = {
  exploredDates: [],
  quizStats: {
    answered: 0,
    correct: 0,
    completedKeys: [],
  },
  notes: {},
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeObjectKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

export function sanitizeNotes(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isSafeObjectKey(k) && isValidIsoDate(k) && typeof v === 'string' && v.trim().length > 0) {
      result[k] = v.slice(0, MAX_NOTE_LENGTH);
    }
  }
  return result;
}

export function sanitizeExploredDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const d of raw) {
    if (typeof d === 'string' && isValidIsoDate(d)) {
      unique.add(d);
    }
  }
  return Array.from(unique);
}

export function sanitizeQuizStats(raw: unknown): QuizStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { answered: 0, correct: 0, completedKeys: [] };
  }
  const obj = raw as Partial<QuizStats>;
  const completedKeys = Array.isArray(obj.completedKeys)
    ? Array.from(
        new Set(
          obj.completedKeys.filter(
            (k): k is string =>
              typeof k === 'string' && k.trim().length > 0 && k.length <= 140 && isSafeObjectKey(k)
          )
        )
      ).slice(0, MAX_QUIZ_KEYS)
    : [];

  const rawAnswered =
    typeof obj.answered === 'number' && Number.isFinite(obj.answered) && obj.answered >= 0
      ? Math.min(MAX_QUIZ_STAT_COUNT, Math.floor(obj.answered))
      : 0;
  const answered = Math.max(rawAnswered, completedKeys.length);

  const rawCorrect =
    typeof obj.correct === 'number' && Number.isFinite(obj.correct) && obj.correct >= 0
      ? Math.min(MAX_QUIZ_STAT_COUNT, Math.floor(obj.correct))
      : 0;
  const correct = Math.min(rawCorrect, answered);

  return { answered, correct, completedKeys };
}

export function sanitizeProgressState(raw: unknown): ProgressState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_PROGRESS_STATE;
  }
  const parsed = raw as Partial<ProgressState>;
  return {
    exploredDates: sanitizeExploredDates(parsed.exploredDates),
    quizStats: sanitizeQuizStats(parsed.quizStats),
    notes: sanitizeNotes(parsed.notes),
  };
}

export function serializeProgressBackup(state: ProgressState): string {
  return JSON.stringify(
    {
      app: 'EduReligioni',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseAndMergeProgressBackup(
  currentState: ProgressState,
  rawJson: string
): { result: BackupImportResult; nextState?: ProgressState } {
  if (!rawJson || rawJson.length > MAX_BACKUP_BYTES) {
    return {
      result: {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        importedQuizzes: 0,
        error: 'File troppo grande o vuoto (limite massimo 512 KB).',
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      result: {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        importedQuizzes: 0,
        error: 'Il file selezionato non contiene JSON valido.',
      },
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      result: {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        importedQuizzes: 0,
        error: 'Struttura del backup non riconosciuta.',
      },
    };
  }

  const wrapper = parsed as Record<string, unknown>;
  const payload =
    wrapper.data && typeof wrapper.data === 'object' && !Array.isArray(wrapper.data)
      ? wrapper.data
      : wrapper;

  const incoming = sanitizeProgressState(payload);
  const importedNotesCount = Object.keys(incoming.notes).length;
  const importedDatesCount = incoming.exploredDates.length;
  const importedQuizCount = incoming.quizStats.completedKeys.length;

  if (
    importedNotesCount === 0 &&
    importedDatesCount === 0 &&
    importedQuizCount === 0 &&
    incoming.quizStats.answered === 0
  ) {
    return {
      result: {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        importedQuizzes: 0,
        error: 'Nessun dato didattico valido trovato nel file di backup.',
      },
    };
  }

  const mergedDates = Array.from(
    new Set([...currentState.exploredDates, ...incoming.exploredDates])
  );
  const mergedNotes: Record<string, string> = { ...currentState.notes, ...incoming.notes };

  const existingKeys = new Set(currentState.quizStats.completedKeys);
  const newlyAddedKeys = incoming.quizStats.completedKeys.filter((k) => !existingKeys.has(k));
  const mergedCompletedKeys = [...currentState.quizStats.completedKeys, ...newlyAddedKeys].slice(
    -MAX_QUIZ_KEYS
  );

  // Preserve monotonic quiz stats without double-counting already imported keys
  let mergedAnswered = Math.max(
    currentState.quizStats.answered,
    incoming.quizStats.answered,
    mergedCompletedKeys.length
  );
  let mergedCorrect = Math.max(currentState.quizStats.correct, incoming.quizStats.correct);

  if (newlyAddedKeys.length > 0 && currentState.quizStats.answered > 0) {
    const incomingRatio =
      incoming.quizStats.answered > 0
        ? incoming.quizStats.correct / incoming.quizStats.answered
        : 0;
    const estimatedNewCorrect = Math.round(newlyAddedKeys.length * incomingRatio);
    mergedAnswered = Math.min(
      MAX_QUIZ_STAT_COUNT,
      Math.max(mergedAnswered, currentState.quizStats.answered + newlyAddedKeys.length)
    );
    mergedCorrect = Math.min(
      mergedAnswered,
      Math.max(mergedCorrect, currentState.quizStats.correct + estimatedNewCorrect)
    );
  }

  const nextState: ProgressState = {
    exploredDates: mergedDates,
    notes: mergedNotes,
    quizStats: {
      answered: mergedAnswered,
      correct: Math.min(mergedCorrect, mergedAnswered),
      completedKeys: mergedCompletedKeys,
    },
  };

  return {
    result: {
      ok: true,
      importedNotes: importedNotesCount,
      importedDates: importedDatesCount,
      importedQuizzes: importedQuizCount,
    },
    nextState,
  };
}
