import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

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

interface ProgressContextType {
  exploredDates: Set<string>;
  quizStats: QuizStats;
  notesCount: number;
  markExplored: (dateKey: string) => void;
  recordQuizAttempt: (quizKey: string, isCorrect: boolean) => void;
  isExplored: (dateKey: string) => boolean;
  getNote: (dateKey: string) => string;
  saveNote: (dateKey: string, text: string) => void;
  getAllNotesSorted: () => SavedLessonNote[];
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
    if (typeof v === 'string' && v.trim().length > 0) {
      result[k] = v;
    }
  }
  return result;
}

function loadInitialProgress(): ProgressState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      exploredDates: Array.isArray(parsed.exploredDates)
        ? parsed.exploredDates.filter((d): d is string => typeof d === 'string')
        : [],
      quizStats: {
        answered: typeof parsed.quizStats?.answered === 'number' ? parsed.quizStats.answered : 0,
        correct: typeof parsed.quizStats?.correct === 'number' ? parsed.quizStats.correct : 0,
        completedKeys: Array.isArray(parsed.quizStats?.completedKeys)
          ? parsed.quizStats.completedKeys.filter((k): k is string => typeof k === 'string')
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
          completedKeys: [...prev.quizStats.completedKeys, quizKey],
        },
      };
    });
  }, []);

  const isExplored = useCallback(
    (dateKey: string) => state.exploredDates.includes(dateKey),
    [state.exploredDates]
  );

  const getNote = useCallback(
    (dateKey: string) => state.notes[dateKey] || '',
    [state.notes]
  );

  const saveNote = useCallback((dateKey: string, text: string) => {
    setState((prev) => {
      const nextNotes = { ...prev.notes };
      if (!text.trim()) {
        delete nextNotes[dateKey];
      } else {
        nextNotes[dateKey] = text;
      }
      return {
        ...prev,
        notes: nextNotes,
      };
    });
  }, []);

  const getAllNotesSorted = useCallback((): SavedLessonNote[] => {
    return Object.entries(state.notes)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim().length > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, text]) => ({ dateKey, text }));
  }, [state.notes]);

  const resetProgress = useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const exploredSet = React.useMemo(() => new Set(state.exploredDates), [state.exploredDates]);
  const notesCount = React.useMemo(
    () =>
      Object.values(state.notes).filter(
        (v): v is string => typeof v === 'string' && v.trim().length > 0
      ).length,
    [state.notes]
  );

  return (
    <ProgressContext.Provider
      value={{
        exploredDates: exploredSet,
        quizStats: state.quizStats,
        notesCount,
        markExplored,
        recordQuizAttempt,
        isExplored,
        getNote,
        saveNote,
        getAllNotesSorted,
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
