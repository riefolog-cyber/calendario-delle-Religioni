import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { isValidIsoDate } from '../data/dailyCurriculum';
import {
  DEFAULT_PROGRESS_STATE,
  MAX_NOTE_LENGTH,
  MAX_QUIZ_KEYS,
  ProgressState,
  QuizStats,
  BackupImportResult,
  sanitizeProgressState,
  serializeProgressBackup,
  parseAndMergeProgressBackup,
} from '../lib/progressBackup';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './AuthContext';

export type { BackupImportResult };

export interface SavedLessonNote {
  dateKey: string;
  text: string;
}

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

interface ProgressContextType {
  exploredDates: Set<string>;
  notedDateKeys: Set<string>;
  quizStats: QuizStats;
  notesCount: number;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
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
const MAX_CLOUD_EXPLORED_DATES = 500;
const SYNC_DEBOUNCE_MS = 1200;

const ProgressContext = createContext<ProgressContextType | undefined>(undefined);

function loadInitialProgress(): ProgressState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS_STATE;
    return sanitizeProgressState(JSON.parse(raw));
  } catch {
    return DEFAULT_PROGRESS_STATE;
  }
}

function clampCloudExplored(dates: string[]): string[] {
  const unique = Array.from(new Set(dates.filter((d) => isValidIsoDate(d))));
  return unique.slice(-MAX_CLOUD_EXPLORED_DATES);
}

function clampCloudQuizKeys(keys: string[]): string[] {
  const unique = Array.from(
    new Set(keys.filter((k) => typeof k === 'string' && k.length >= 1 && k.length <= 140))
  );
  return unique.slice(-MAX_QUIZ_KEYS);
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const [state, setState] = useState<ProgressState>(loadInitialProgress);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('local');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const stateRef = useRef<ProgressState>(state);
  stateRef.current = state;

  const uidRef = useRef<string | null>(null);
  uidRef.current = user?.uid ?? null;

  const remoteNoteKeysRef = useRef<Set<string>>(new Set());
  const progressTimerRef = useRef<number | null>(null);
  const noteTimersRef = useRef<Map<string, number>>(new Map());
  const isHydratedRef = useRef(false);

  // Always persist offline-first locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const flushProgressToCloud = useCallback(async (uid: string, snapshot: ProgressState) => {
    const docPath = `teachers/${uid}`;
    const teacherRef = doc(db, 'teachers', uid);
    const explored = clampCloudExplored(snapshot.exploredDates);
    const completedQuizKeys = clampCloudQuizKeys(snapshot.quizStats.completedKeys);
    const quizAnswered = Math.min(10000, Math.max(0, Math.floor(snapshot.quizStats.answered)));
    const quizCorrect = Math.min(quizAnswered, Math.max(0, Math.floor(snapshot.quizStats.correct)));

    setCloudSyncStatus('syncing');
    try {
      await updateDoc(teacherRef, {
        exploredDates: explored,
        quizAnswered,
        quizCorrect,
        completedQuizKeys,
        updatedAt: serverTimestamp(),
      });
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError('Sincronizzazione cloud temporaneamente non riuscita. Dati salvati in locale.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      } catch {
        // Logged structured Firestore error; keep offline-first UX running
      }
    }
  }, []);

  const scheduleProgressCloudSync = useCallback(
    (nextState: ProgressState) => {
      const uid = uidRef.current;
      if (!uid || !isHydratedRef.current) return;
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current);
      }
      progressTimerRef.current = window.setTimeout(() => {
        progressTimerRef.current = null;
        void flushProgressToCloud(uid, nextState);
      }, SYNC_DEBOUNCE_MS);
    },
    [flushProgressToCloud]
  );

  const flushNoteToCloud = useCallback(async (uid: string, dateKey: string, text: string) => {
    if (!isValidIsoDate(dateKey)) return;
    const notePath = `teachers/${uid}/notes/${dateKey}`;
    const noteRef = doc(db, 'teachers', uid, 'notes', dateKey);
    const trimmed = text.trim().slice(0, MAX_NOTE_LENGTH);

    setCloudSyncStatus('syncing');
    try {
      if (!trimmed) {
        if (remoteNoteKeysRef.current.has(dateKey)) {
          await deleteDoc(noteRef);
          remoteNoteKeysRef.current.delete(dateKey);
        }
      } else if (remoteNoteKeysRef.current.has(dateKey)) {
        await updateDoc(noteRef, {
          text: trimmed,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(noteRef, {
          ownerId: uid,
          dateKey,
          text: trimmed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        remoteNoteKeysRef.current.add(dateKey);
      }
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError('Impossibile salvare l’appunto sul cloud. Resta salvato localmente.');
      try {
        handleFirestoreError(
          err,
          !trimmed ? OperationType.DELETE : OperationType.WRITE,
          notePath
        );
      } catch {
        // Structured error logged; keep local UX intact
      }
    }
  }, []);

  const scheduleNoteCloudSync = useCallback(
    (dateKey: string, text: string) => {
      const uid = uidRef.current;
      if (!uid || !isHydratedRef.current) return;
      const existingTimer = noteTimersRef.current.get(dateKey);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(() => {
        noteTimersRef.current.delete(dateKey);
        void flushNoteToCloud(uid, dateKey, text);
      }, SYNC_DEBOUNCE_MS);
      noteTimersRef.current.set(dateKey, timerId);
    },
    [flushNoteToCloud]
  );

  // Hydrate and subscribe when authenticated
  useEffect(() => {
    if (!authReady) return;

    const uid = user?.uid;
    if (!uid) {
      isHydratedRef.current = false;
      remoteNoteKeysRef.current.clear();
      setCloudSyncStatus('local');
      setCloudSyncError(null);
      return;
    }

    let cancelled = false;
    let unsubTeacher: (() => void) | null = null;
    let unsubNotes: (() => void) | null = null;

    const teacherPath = `teachers/${uid}`;
    const notesPath = `teachers/${uid}/notes`;
    const teacherRef = doc(db, 'teachers', uid);
    const notesQuery = query(
      collection(db, 'teachers', uid, 'notes'),
      where('ownerId', '==', uid),
      limit(300)
    );

    const bootstrapCloudSync = async () => {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      try {
        const local = stateRef.current;
        const teacherSnap = await getDoc(teacherRef);

        if (cancelled) return;

        if (!teacherSnap.exists()) {
          // Initialize cloud profile from local offline progress
          const explored = clampCloudExplored(local.exploredDates);
          const completedQuizKeys = clampCloudQuizKeys(local.quizStats.completedKeys);
          const quizAnswered = Math.min(10000, Math.max(0, Math.floor(local.quizStats.answered)));
          const quizCorrect = Math.min(
            quizAnswered,
            Math.max(0, Math.floor(local.quizStats.correct))
          );

          await setDoc(teacherRef, {
            ownerId: uid,
            exploredDates: explored,
            quizAnswered,
            quizCorrect,
            completedQuizKeys,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Upload any existing local notes in a bounded batch
          const localNoteEntries = Object.entries(local.notes).filter(
            (entry): entry is [string, string] =>
              isValidIsoDate(entry[0]) && typeof entry[1] === 'string' && entry[1].trim().length > 0
          );
          if (localNoteEntries.length > 0) {
            const batch = writeBatch(db);
            for (const [dateKey, rawText] of localNoteEntries.slice(0, 200)) {
              const noteRef = doc(db, 'teachers', uid, 'notes', dateKey);
              batch.set(noteRef, {
                ownerId: uid,
                dateKey,
                text: rawText.trim().slice(0, MAX_NOTE_LENGTH),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              remoteNoteKeysRef.current.add(dateKey);
            }
            await batch.commit();
          }
        } else {
          // Merge remote cloud data with local offline data non-destructively
          const remoteData = teacherSnap.data();
          const remoteExplored = Array.isArray(remoteData.exploredDates)
            ? remoteData.exploredDates.filter((d): d is string => typeof d === 'string' && isValidIsoDate(d))
            : [];
          const remoteQuizKeys = Array.isArray(remoteData.completedQuizKeys)
            ? remoteData.completedQuizKeys.filter(
                (k): k is string => typeof k === 'string' && k.length >= 1 && k.length <= 140
              )
            : [];
          const remoteAnswered =
            typeof remoteData.quizAnswered === 'number' && Number.isFinite(remoteData.quizAnswered)
              ? Math.max(0, Math.floor(remoteData.quizAnswered))
              : 0;
          const remoteCorrect =
            typeof remoteData.quizCorrect === 'number' && Number.isFinite(remoteData.quizCorrect)
              ? Math.min(remoteAnswered, Math.max(0, Math.floor(remoteData.quizCorrect)))
              : 0;

          const notesSnap = await getDocs(notesQuery);
          if (cancelled) return;

          const remoteNotes: Record<string, string> = {};
          const remoteKeys = new Set<string>();
          notesSnap.forEach((docSnap) => {
            const d = docSnap.data();
            if (isValidIsoDate(docSnap.id) && typeof d.text === 'string' && d.text.trim()) {
              remoteNotes[docSnap.id] = d.text.slice(0, MAX_NOTE_LENGTH);
              remoteKeys.add(docSnap.id);
            }
          });
          remoteNoteKeysRef.current = remoteKeys;

          const mergedExplored = clampCloudExplored([...remoteExplored, ...local.exploredDates]);
          const mergedQuizKeys = clampCloudQuizKeys([
            ...remoteQuizKeys,
            ...local.quizStats.completedKeys,
          ]);
          const mergedAnswered = Math.min(
            10000,
            Math.max(remoteAnswered, local.quizStats.answered, mergedQuizKeys.length)
          );
          const mergedCorrect = Math.min(
            mergedAnswered,
            Math.max(remoteCorrect, local.quizStats.correct)
          );

          // Push local-only notes that don't exist in cloud yet
          const localOnlyNotes = Object.entries(local.notes).filter(
            (entry): entry is [string, string] =>
              isValidIsoDate(entry[0]) &&
              typeof entry[1] === 'string' &&
              entry[1].trim().length > 0 &&
              !remoteKeys.has(entry[0])
          );
          if (localOnlyNotes.length > 0) {
            const batch = writeBatch(db);
            for (const [dateKey, rawText] of localOnlyNotes.slice(0, 200)) {
              const trimmed = rawText.trim().slice(0, MAX_NOTE_LENGTH);
              batch.set(doc(db, 'teachers', uid, 'notes', dateKey), {
                ownerId: uid,
                dateKey,
                text: trimmed,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              remoteNotes[dateKey] = trimmed;
              remoteNoteKeysRef.current.add(dateKey);
            }
            await batch.commit();
          }

          const progressChanged =
            mergedExplored.length !== remoteExplored.length ||
            mergedQuizKeys.length !== remoteQuizKeys.length ||
            mergedAnswered !== remoteAnswered ||
            mergedCorrect !== remoteCorrect;

          if (progressChanged) {
            await updateDoc(teacherRef, {
              exploredDates: mergedExplored,
              quizAnswered: mergedAnswered,
              quizCorrect: mergedCorrect,
              completedQuizKeys: mergedQuizKeys,
              updatedAt: serverTimestamp(),
            });
          }

          setState({
            exploredDates: mergedExplored,
            notes: remoteNotes,
            quizStats: {
              answered: mergedAnswered,
              correct: mergedCorrect,
              completedKeys: mergedQuizKeys,
            },
          });
        }

        if (cancelled) return;
        isHydratedRef.current = true;
        setCloudSyncStatus('synced');

        // Live sync across open devices (never writes inside onSnapshot)
        unsubTeacher = onSnapshot(
          teacherRef,
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data();
            const explored = Array.isArray(d.exploredDates)
              ? clampCloudExplored(d.exploredDates.filter((x): x is string => typeof x === 'string'))
              : [];
            const completedKeys = Array.isArray(d.completedQuizKeys)
              ? clampCloudQuizKeys(
                  d.completedQuizKeys.filter((x): x is string => typeof x === 'string')
                )
              : [];
            const answered =
              typeof d.quizAnswered === 'number' && Number.isFinite(d.quizAnswered)
                ? Math.max(0, Math.floor(d.quizAnswered))
                : 0;
            const correct =
              typeof d.quizCorrect === 'number' && Number.isFinite(d.quizCorrect)
                ? Math.min(answered, Math.max(0, Math.floor(d.quizCorrect)))
                : 0;

            setState((prev) => ({
              ...prev,
              exploredDates: explored,
              quizStats: { answered, correct, completedKeys },
            }));
          },
          (error) => {
            setCloudSyncStatus('error');
            setCloudSyncError('Connessione cloud interrotta. Dati conservati in locale.');
            try {
              handleFirestoreError(error, OperationType.GET, teacherPath);
            } catch {
              // Logged structured error
            }
          }
        );

        unsubNotes = onSnapshot(
          notesQuery,
          (snap) => {
            const nextNotes: Record<string, string> = {};
            const nextRemoteKeys = new Set<string>();
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              if (isValidIsoDate(docSnap.id) && typeof d.text === 'string' && d.text.trim()) {
                nextNotes[docSnap.id] = d.text.slice(0, MAX_NOTE_LENGTH);
                nextRemoteKeys.add(docSnap.id);
              }
            });
            remoteNoteKeysRef.current = nextRemoteKeys;
            setState((prev) => ({
              ...prev,
              notes: nextNotes,
            }));
          },
          (error) => {
            setCloudSyncStatus('error');
            setCloudSyncError('Sincronizzazione appunti sospesa. Dati conservati in locale.');
            try {
              handleFirestoreError(error, OperationType.LIST, notesPath);
            } catch {
              // Logged structured error
            }
          }
        );
      } catch (err) {
        if (cancelled) return;
        setCloudSyncStatus('error');
        setCloudSyncError('Sincronizzazione cloud non disponibile. L’app continua in locale.');
        try {
          handleFirestoreError(err, OperationType.GET, teacherPath);
        } catch {
          // Structured error logged
        }
      }
    };

    void bootstrapCloudSync();

    return () => {
      cancelled = true;
      isHydratedRef.current = false;
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      noteTimersRef.current.forEach((t) => window.clearTimeout(t));
      noteTimersRef.current.clear();
      unsubTeacher?.();
      unsubNotes?.();
    };
  }, [authReady, user?.uid]);

  const markExplored = useCallback(
    (dateKey: string) => {
      if (!isValidIsoDate(dateKey)) return;
      setState((prev) => {
        if (prev.exploredDates.includes(dateKey)) return prev;
        const next: ProgressState = {
          ...prev,
          exploredDates: [...prev.exploredDates, dateKey].slice(-MAX_CLOUD_EXPLORED_DATES),
        };
        scheduleProgressCloudSync(next);
        return next;
      });
    },
    [scheduleProgressCloudSync]
  );

  const recordQuizAttempt = useCallback(
    (quizKey: string, isCorrect: boolean) => {
      if (!quizKey || quizKey.length > 140) return;
      setState((prev) => {
        if (prev.quizStats.completedKeys.includes(quizKey)) {
          return prev;
        }
        const next: ProgressState = {
          ...prev,
          quizStats: {
            answered: prev.quizStats.answered + 1,
            correct: prev.quizStats.correct + (isCorrect ? 1 : 0),
            completedKeys: [...prev.quizStats.completedKeys, quizKey].slice(-MAX_QUIZ_KEYS),
          },
        };
        scheduleProgressCloudSync(next);
        return next;
      });
    },
    [scheduleProgressCloudSync]
  );

  const getNote = useCallback((dateKey: string) => state.notes[dateKey] || '', [state.notes]);

  const saveNote = useCallback(
    (dateKey: string, text: string) => {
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
      scheduleNoteCloudSync(dateKey, text);
    },
    [scheduleNoteCloudSync]
  );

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
    return serializeProgressBackup(stateRef.current);
  }, []);

  const importBackupJson = useCallback(
    (rawJson: string): BackupImportResult => {
      const { result, nextState } = parseAndMergeProgressBackup(stateRef.current, rawJson);
      if (result.ok && nextState) {
        setState(nextState);
        const uid = uidRef.current;
        if (uid && isHydratedRef.current) {
          scheduleProgressCloudSync(nextState);
          Object.entries(nextState.notes).forEach(([dateKey, text]) => {
            scheduleNoteCloudSync(dateKey, text);
          });
        }
      }
      return result;
    },
    [scheduleProgressCloudSync, scheduleNoteCloudSync]
  );

  const resetProgress = useCallback(() => {
    setState(DEFAULT_PROGRESS_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }

    const uid = uidRef.current;
    if (uid && isHydratedRef.current) {
      void (async () => {
        setCloudSyncStatus('syncing');
        const teacherPath = `teachers/${uid}`;
        try {
          await updateDoc(doc(db, 'teachers', uid), {
            exploredDates: [],
            quizAnswered: 0,
            quizCorrect: 0,
            completedQuizKeys: [],
            updatedAt: serverTimestamp(),
          });
          const keysToDelete: string[] = Array.from(remoteNoteKeysRef.current);
          if (keysToDelete.length > 0) {
            const batch = writeBatch(db);
            for (const dateKey of keysToDelete.slice(0, 300)) {
              batch.delete(doc(db, 'teachers', uid, 'notes', dateKey));
            }
            await batch.commit();
            remoteNoteKeysRef.current.clear();
          }
          setCloudSyncStatus('synced');
        } catch (err) {
          setCloudSyncStatus('error');
          try {
            handleFirestoreError(err, OperationType.UPDATE, teacherPath);
          } catch {
            // Logged structured error
          }
        }
      })();
    }
  }, []);

  const exploredDates = useMemo(() => new Set(state.exploredDates), [state.exploredDates]);
  const notedDateKeys = useMemo(
    () =>
      new Set(
        Object.entries(state.notes)
          .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
          .map(([k]) => k)
      ),
    [state.notes]
  );
  const notesCount = notedDateKeys.size;

  const contextValue = useMemo<ProgressContextType>(
    () => ({
      exploredDates,
      notedDateKeys,
      quizStats: state.quizStats,
      notesCount,
      cloudSyncStatus,
      cloudSyncError,
      markExplored,
      recordQuizAttempt,
      getNote,
      saveNote,
      getAllNotesSorted,
      exportBackupJson,
      importBackupJson,
      resetProgress,
    }),
    [
      exploredDates,
      notedDateKeys,
      state.quizStats,
      notesCount,
      cloudSyncStatus,
      cloudSyncError,
      markExplored,
      recordQuizAttempt,
      getNote,
      saveNote,
      getAllNotesSorted,
      exportBackupJson,
      importBackupJson,
      resetProgress,
    ]
  );

  return <ProgressContext.Provider value={contextValue}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
