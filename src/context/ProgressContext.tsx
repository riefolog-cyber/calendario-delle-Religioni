import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { isValidIsoDate } from '../data/dailyCurriculum';

const MAX_NOTE_LENGTH = 4000;
const MAX_BACKUP_BYTES = 512 * 1024;
const MAX_QUIZ_KEYS = 600;

interface QuizStats {
  answered: number;
  correct: number;
  completedKeys: string[];
}

interface ProgressState {
  exploredDates: string[]; // 'yyyy-MM-dd'
  quizStats: QuizStats;
  notes: Record<string, string>; // dateKey -> note
}

export interface SavedLessonNote {
  dateKey: string;
  text: string;
}

export interface BackupImportResult {
  ok: boolean;
  importedNotes: number;
  importedDates: number;
  error?: string;
}

interface ProgressContextType {
  exploredDates: Set<string>;
  notedDateKeys: Set<string>;
  quizStats: QuizStats;
  notesCount: number;
  markExplored: (dateKey: string) => void;
  recordQuizAttempt: (quizKey: string, isCorrect: boolean) => void;
  getNote: (dateKey: string) => string;
  saveNote: (dateKey: string, text: string) => void;
  getAllNotesSorted: () => SavedLessonNote[];
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => BackupImportResult;
  resetProgress: () => void;
}

const STORAGE_KEY = 'edureligioni_progress_v1';

const DEFAULT_STATE: ProgressState = {
  exploredDates: [],
  quizStats: {
    answered: 0,
    correct: 0,
    completedKeys: [],
  },
  notes: {},
};

const ProgressContext = createContext<ProgressContextType | undefined>(undefined);

function sanitizeNotes(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (
      k !== '__proto__' &&
      k !== 'constructor' &&
      k !== 'prototype' &&
      isValidIsoDate(k) &&
      typeof v === 'string' &&
      v.trim().length > 0
    ) {
      result[k] = v.slice(0, MAX_NOTE_LENGTH);
    }
  }
  return result;
}

function sanitizeExploredDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const d of raw) {
    if (typeof d === 'string' && isValidIsoDate(d)) {
      unique.add(d);
    }
  }
  return Array.from(unique);
}

function loadInitialProgress(): ProgressState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      exploredDates: sanitizeExploredDates(parsed.exploredDates),
      quizStats: {
        answered:
          typeof parsed.quizStats?.answered === 'number' && parsed.quizStats.answered >= 0
            ? Math.floor(parsed.quizStats.answered)
            : 0,
        correct:
          typeof parsed.quizStats?.correct === 'number' && parsed.quizStats.correct >= 0
            ? Math.floor(parsed.quizStats.correct)
            : 0,
        completedKeys: Array.isArray(parsed.quizStats?.completedKeys)
          ? parsed.quizStats.completedKeys
              .filter((k): k is string => typeof k === 'string' && k.length <= 140)
              .slice(0, MAX_QUIZ_KEYS)
          : [],
      },
      notes: sanitizeNotes(parsed.notes),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ProgressState>(loadInitialProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const markExplored = useCallback((dateKey: string) => {
    if (!isValidIsoDate(dateKey)) return;
    setState((prev) => {
      if (prev.exploredDates.includes(dateKey)) return prev;
      return {
        ...prev,
        exploredDates: [...prev.exploredDates, dateKey],
      };
    });
  }, []);

  const recordQuizAttempt = useCallback((quizKey: string, isCorrect: boolean) => {
    setState((prev) => {
      if (prev.quizStats.completedKeys.includes(quizKey)) {
        return prev;
      }
      return {
        ...prev,
        quizStats: {
          answered: prev.quizStats.answered + 1,
          correct: prev.quizStats.correct + (isCorrect ? 1 : 0),
          completedKeys: [...prev.quizStats.completedKeys, quizKey].slice(-MAX_QUIZ_KEYS),
        },
      };
    });
  }, []);

  const getNote = useCallback(
    (dateKey: string) => state.notes[dateKey] || '',
    [state.notes]
  );

  const saveNote = useCallback((dateKey: string, text: string) => {
    if (!isValidIsoDate(dateKey)) return;
    setState((prev) => {
      const nextNotes = { ...prev.notes };
      if (!text.trim()) {
        delete nextNotes[dateKey];
      } else {
        nextNotes[dateKey] = text.slice(0, MAX_NOTE_LENGTH);
      }
      return {
        ...prev,
        notes: nextNotes,
      };
    });
  }, []);

  const getAllNotesSorted = useCallback((): SavedLessonNote[] => {
    return Object.entries(state.notes)
      .filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === 'string' && entry[1].trim().length > 0
      )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, text]) => ({ dateKey, text }));
  }, [state.notes]);

  const exportBackupJson = useCallback((): string => {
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
  }, [state]);

  const importBackupJson = useCallback((rawJson: string): BackupImportResult => {
    if (!rawJson || rawJson.length > MAX_BACKUP_BYTES) {
      return {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        error: 'File troppo grande o vuoto (limite massimo 512 KB).',
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        error: 'Il file selezionato non contiene JSON valido.',
      };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        error: 'Struttura del backup non riconosciuta.',
      };
    }

    const wrapper = parsed as Record<string, unknown>;
    const payload =
      wrapper.data && typeof wrapper.data === 'object' && !Array.isArray(wrapper.data)
        ? (wrapper.data as Partial<ProgressState>)
        : (wrapper as Partial<ProgressState>);

    const validNotes = sanitizeNotes(payload.notes);
    const validDates = sanitizeExploredDates(payload.exploredDates);
    const importedNotesCount = Object.keys(validNotes).length;
    const importedDatesCount = validDates.length;

    if (importedNotesCount === 0 && importedDatesCount === 0) {
      return {
        ok: false,
        importedNotes: 0,
        importedDates: 0,
        error: 'Nessun appunto o giorno valido trovato nel file di backup.',
      };
    }

    setState((prev) => {
      const mergedDates = Array.from(new Set([...prev.exploredDates, ...validDates]));
      const mergedNotes = { ...prev.notes, ...validNotes };
      return {
        ...prev,
        exploredDates: mergedDates,
        notes: mergedNotes,
      };
    });

    return {
      ok: true,
      importedNotes: importedNotesCount,
      importedDates: importedDatesCount,
    };
  }, []);

  const resetProgress = useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const exploredSet = React.useMemo(() => new Set(state.exploredDates), [state.exploredDates]);
  const notedDateKeys = React.useMemo(
    () =>
      new Set(
        Object.entries(state.notes)
          .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
          .map(([k]) => k)
      ),
    [state.notes]
  );
  const notesCount = notedDateKeys.size;

  return (
    <ProgressContext.Provider
      value={{
        exploredDates: exploredSet,
        notedDateKeys,
        quizStats: state.quizStats,
        notesCount,
        markExplored,
        recordQuizAttempt,
        getNote,
        saveNote,
        getAllNotesSorted,
        exportBackupJson,
        importBackupJson,
        resetProgress,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
