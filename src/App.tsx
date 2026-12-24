/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Filter,
  Info,
  Search,
  Sun,
  RefreshCw,
  CalendarClock,
  Award,
  RotateCcw,
  Trophy,
  Compass,
  NotebookPen,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  WifiOff,
  Cloud,
  CloudCheck,
  LogOut,
  Loader2,
} from 'lucide-react';
import { Calendar, type PeriodFilter } from './components/Calendar';
import { PrintableStudyPlan } from './components/PrintableStudyPlan';
import { ThemeToggle } from './components/ThemeToggle';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProgressProvider, useProgress } from './context/ProgressContext';
import {
  Holiday,
  Religion,
  RELIGIONS,
  RELIGION_COLORS,
  RELIGION_HEX_COLORS,
  RELIGION_EMOJIS,
  getHolidaysForYear,
  getUpcomingHolidays,
  getHolidaysForDateKey,
} from './data/holidays';
import {
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
  SUPPORTED_YEARS,
  isSupportedYear,
  isValidIsoDate,
} from './data/dailyCurriculum';
import { cn } from './lib/utils';
import { parseISO, format, addDays, isValid, isLeapYear } from 'date-fns';
import { it } from 'date-fns/locale';

const HolidayModal = lazy(() =>
  import('./components/HolidayModal').then((m) => ({ default: m.HolidayModal }))
);
const QuizChallengeModal = lazy(() =>
  import('./components/QuizChallengeModal').then((m) => ({ default: m.QuizChallengeModal }))
);
const TraditionsAtlasModal = lazy(() =>
  import('./components/TraditionsAtlasModal').then((m) => ({ default: m.TraditionsAtlasModal }))
);
const NotesNotebookModal = lazy(() =>
  import('./components/NotesNotebookModal').then((m) => ({ default: m.NotesNotebookModal }))
);
const UpcomingHolidaysModal = lazy(() =>
  import('./components/UpcomingHolidaysModal').then((m) => ({
    default: m.UpcomingHolidaysModal,
  }))
);

const ABRAHAMIC_RELIGIONS: Religion[] = ['Cristianesimo', 'Ebraismo', 'Islam'];
const EASTERN_RELIGIONS: Religion[] = [
  'Induismo',
  'Buddhismo',
  'Sikhismo',
  'Taoismo',
  'Shintoismo',
];

const YEAR_STORAGE_KEY = 'edureligioni_year';
const HASH_DATE_PATTERN = /^#(\d{4}-\d{2}-\d{2})$/;

function getDefaultCalendarYear(): number {
  const realYear = new Date().getFullYear();
  if (isSupportedYear(realYear)) return realYear;
  return MIN_CALENDAR_YEAR;
}

function parseDateFromHash(hash: string): Date | null {
  const match = HASH_DATE_PATTERN.exec(hash);
  if (!match || !isValidIsoDate(match[1])) return null;
  const parsed = parseISO(match[1]);
  if (!isValid(parsed) || !isSupportedYear(parsed.getFullYear())) return null;
  return parsed;
}

function loadInitialYear(): number {
  if (typeof window === 'undefined') return getDefaultCalendarYear();
  const hashDate = parseDateFromHash(window.location.hash);
  if (hashDate) return hashDate.getFullYear();
  try {
    const saved = Number(localStorage.getItem(YEAR_STORAGE_KEY));
    if (isSupportedYear(saved)) return saved;
  } catch {
    // Ignore storage read error
  }
  return getDefaultCalendarYear();
}

function getSafeDateInYear(year: number, month: number, day: number): Date {
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDayOfMonth));
}

function MainApp() {
  const [selectedYear, setSelectedYear] = useState<number>(loadInitialYear);
  const [selectedReligions, setSelectedReligions] = useState<Set<Religion>>(new Set(RELIGIONS));
  const [selectedDayData, setSelectedDayData] = useState<{
    date: Date;
    holidays: Holiday[];
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const hashDate = parseDateFromHash(window.location.hash);
    if (!hashDate) return null;
    const dayHolidays = getHolidaysForDateKey(format(hashDate, 'yyyy-MM-dd'));
    return { date: hashDate, holidays: dayHolidays };
  });
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isAtlasOpen, setIsAtlasOpen] = useState(false);
  const [atlasInitialReligion, setAtlasInitialReligion] = useState<Religion>('Cristianesimo');
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const [isOffline, setIsOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const [calendarPeriod, setCalendarPeriod] = useState<PeriodFilter>('all');
  const [calendarMonthFilter, setCalendarMonthFilter] = useState<number | null>(null);
  const [calendarOnlyOverlaps, setCalendarOnlyOverlaps] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const { user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser } = useAuth();
  const {
    exploredDates,
    quizStats,
    notesCount,
    cloudSyncStatus,
    cloudSyncError,
    resetProgress,
  } = useProgress();

  const defaultYear = getDefaultCalendarYear();
  const isCurrentRealYear = new Date().getFullYear() === selectedYear;
  const isSelectedLeapYear = isLeapYear(new Date(selectedYear, 0, 1));
  const totalDaysInYear = isSelectedLeapYear ? 366 : 365;
  const canGoPrevYear = selectedYear > MIN_CALENDAR_YEAR;
  const canGoNextYear = selectedYear < MAX_CALENDAR_YEAR;

  const handleYearChange = useCallback((nextYear: number) => {
    if (!isSupportedYear(nextYear)) return;
    setSelectedYear(nextYear);
    try {
      localStorage.setItem(YEAR_STORAGE_KEY, String(nextYear));
    } catch {
      // Ignore storage write error
    }
  }, []);

  const openAtlasFor = useCallback((religion: Religion = 'Cristianesimo') => {
    setAtlasInitialReligion(religion);
    setIsAtlasOpen(true);
  }, []);

  const toggleReligion = (religion: Religion) => {
    const newSelected = new Set(selectedReligions);
    if (newSelected.has(religion)) {
      newSelected.delete(religion);
    } else {
      newSelected.add(religion);
    }
    setSelectedReligions(newSelected);
  };

  const selectAll = () => setSelectedReligions(new Set(RELIGIONS));
  const selectAbrahamic = () => setSelectedReligions(new Set(ABRAHAMIC_RELIGIONS));
  const selectEastern = () => setSelectedReligions(new Set(EASTERN_RELIGIONS));
  const clearAll = () => setSelectedReligions(new Set());

  const scrollToCalendar = () => {
    document.getElementById('calendario')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Sync URL hash (#YYYY-MM-DD) when opening/navigating/closing a day modal
  useEffect(() => {
    if (selectedDayData) {
      const targetHash = `#${format(selectedDayData.date, 'yyyy-MM-dd')}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    } else if (HASH_DATE_PATTERN.test(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [selectedDayData]);

  // Support external hash changes (e.g., pasted deep link to any year 2026-2035)
  useEffect(() => {
    const handleHashChange = () => {
      const hashDate = parseDateFromHash(window.location.hash);
      if (hashDate) {
        handleYearChange(hashDate.getFullYear());
        const dayHolidays = getHolidaysForDateKey(format(hashDate, 'yyyy-MM-dd'));
        setSelectedDayData({ date: hashDate, holidays: dayHolidays });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [handleYearChange]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global keyboard shortcut: '/' to focus search, 'Escape' to clear search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (selectedDayData || isQuizOpen || isAtlasOpen || isNotesOpen || isUpcomingOpen) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (
        e.key === '/' &&
        document.activeElement !== searchInputRef.current &&
        activeTag !== 'INPUT' &&
        activeTag !== 'TEXTAREA' &&
        activeTag !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape' && (searchQuery || searchFocused)) {
        setSearchQuery('');
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    searchQuery,
    searchFocused,
    selectedDayData,
    isQuizOpen,
    isAtlasOpen,
    isNotesOpen,
    isUpcomingOpen,
  ]);

  const yearHolidays = useMemo(() => getHolidaysForYear(selectedYear), [selectedYear]);

  // Count holidays per religion in selected year
  const holidayCounts = useMemo(() => {
    const counts: Record<Religion, number> = {
      Cristianesimo: 0,
      Ebraismo: 0,
      Islam: 0,
      Induismo: 0,
      Buddhismo: 0,
      Sikhismo: 0,
      Taoismo: 0,
      Shintoismo: 0,
    };
    yearHolidays.forEach((h) => {
      counts[h.religion] = (counts[h.religion] || 0) + 1;
    });
    return counts;
  }, [yearHolidays]);

  const filteredHolidays = useMemo(() => {
    return yearHolidays.filter((h) => selectedReligions.has(h.religion));
  }, [yearHolidays, selectedReligions]);

  // Highlight the most notable cross-tradition same-day coincidence in the selected year
  const spotlightCoincidence = useMemo(() => {
    const byDate = new Map<string, Holiday[]>();
    for (const h of filteredHolidays) {
      const existing = byDate.get(h.date);
      if (existing) existing.push(h);
      else byDate.set(h.date, [h]);
    }
    const candidates: Array<{ date: string; holidays: Holiday[]; score: number }> = [];
    byDate.forEach((list, date) => {
      if (list.length < 2) return;
      const distinctReligions = new Set(list.map((h) => h.religion));
      if (distinctReligions.size < 2) return;
      const isStandardLunarNewYearPair =
        list.length === 2 &&
        distinctReligions.has('Taoismo') &&
        distinctReligions.has('Buddhismo');
      const score = list.length * 10 + (isStandardLunarNewYearPair ? 0 : 20);
      candidates.push({ date, holidays: list, score });
    });
    candidates.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
    return candidates[0] || null;
  }, [filteredHolidays]);

  // Search results for holiday search bar (supports holiday name, tradition, and Italian month name)
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return yearHolidays.filter((h) => {
      const monthLabel = format(parseISO(h.date), 'MMMM', { locale: it }).toLowerCase();
      return (
        h.name.toLowerCase().includes(query) ||
        h.religion.toLowerCase().includes(query) ||
        monthLabel.includes(query)
      );
    });
  }, [yearHolidays, searchQuery]);

  // Upcoming holidays: from today in the real current year, or from Jan 1 when browsing future years
  const upcomingHolidays = useMemo(() => {
    const now = new Date();
    const refDate =
      now.getFullYear() === selectedYear
        ? new Date(selectedYear, now.getMonth(), now.getDate())
        : new Date(selectedYear, 0, 1);
    return getUpcomingHolidays(refDate, filteredHolidays, 4);
  }, [filteredHolidays, selectedYear]);

  const featuredUpcoming = upcomingHolidays[0] || null;
  const secondaryUpcoming = upcomingHolidays.slice(1, 4);

  const openDateInModal = useCallback(
    (targetDate: Date) => {
      const targetYear = targetDate.getFullYear();
      if (isSupportedYear(targetYear) && targetYear !== selectedYear) {
        handleYearChange(targetYear);
      }
      const dateKey = format(targetDate, 'yyyy-MM-dd');
      const dayHolidays = getHolidaysForDateKey(dateKey).filter((h) =>
        selectedReligions.has(h.religion)
      );
      setSelectedDayData({ date: targetDate, holidays: dayHolidays });
    },
    [selectedReligions, selectedYear, handleYearChange]
  );

  const selectSearchHoliday = useCallback((holiday: Holiday) => {
    const dateObj = parseISO(holiday.date);
    setSelectedDayData({ date: dateObj, holidays: getHolidaysForDateKey(holiday.date) });
    setSearchQuery('');
    setSearchFocused(false);
    setActiveSearchIdx(0);
  }, []);

  const handleCalendarDayClick = useCallback((date: Date, holidays: Holiday[]) => {
    setSelectedDayData({ date, holidays });
  }, []);

  const handleOpenToday = () => {
    const now = new Date();
    const targetDate = getSafeDateInYear(selectedYear, now.getMonth(), now.getDate());
    openDateInModal(targetDate);
  };

  const handleJumpToDate = useCallback(
    (targetDate: Date, preferredHoliday?: Holiday) => {
      const targetYear = targetDate.getFullYear();
      if (isSupportedYear(targetYear) && targetYear !== selectedYear) {
        handleYearChange(targetYear);
      }
      const dateKey = format(targetDate, 'yyyy-MM-dd');
      const dayHolidays = getHolidaysForDateKey(dateKey);
      if (preferredHoliday && dayHolidays.length > 1) {
        const ordered = [
          ...dayHolidays.filter((h) => h.id === preferredHoliday.id),
          ...dayHolidays.filter((h) => h.id !== preferredHoliday.id),
        ];
        setSelectedDayData({ date: targetDate, holidays: ordered });
      } else {
        setSelectedDayData({ date: targetDate, holidays: dayHolidays });
      }
    },
    [selectedYear, handleYearChange]
  );

  const handleNavigateModalDay = useCallback(
    (offset: number) => {
      if (!selectedDayData) return;
      const nextDate = addDays(selectedDayData.date, offset);
      if (!isSupportedYear(nextDate.getFullYear())) return;
      openDateInModal(nextDate);
    },
    [selectedDayData, openDateInModal]
  );

  const quizAccuracy =
    quizStats.answered > 0
      ? Math.round((quizStats.correct / quizStats.answered) * 100)
      : 0;

  const exploredInSelectedYear = useMemo(() => {
    const prefix = `${selectedYear}-`;
    let count = 0;
    exploredDates.forEach((d) => {
      if (d.startsWith(prefix)) count += 1;
    });
    return count;
  }, [exploredDates, selectedYear]);

  // Exploration progress toward key dates in the selected year
  const explorationRatio =
    yearHolidays.length > 0 ? Math.min(1, exploredInSelectedYear / yearHolidays.length) : 0;

  const showSearchDropdown = searchFocused && searchQuery.trim().length > 0;
  const todayFormatted = useMemo(() => {
    const now = new Date();
    return format(getSafeDateInYear(selectedYear, now.getMonth(), now.getDate()), 'd MMMM yyyy', {
      locale: it,
    });
  }, [selectedYear]);

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink transition-colors duration-200">
      {/* Accessible Skip Link */}
      <a
        href="#calendario"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-accent-solid focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Salta al calendario
      </a>

      {/* Top Bar Contract: 3 clean zones, responsive gap so ThemeToggle never clips */}
      <header className="sticky top-0 z-30 bg-[var(--header-bg)] backdrop-blur-md border-b border-hairline transition-colors duration-200 print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            EduReligioni
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-secondary"
            aria-label="Navigazione principale"
          >
            <button
              type="button"
              onClick={() => setIsUpcomingOpen(true)}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prossime festività
            </button>
            <button
              type="button"
              onClick={scrollToCalendar}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Calendario {selectedYear}
            </button>
            <button
              type="button"
              onClick={() => openAtlasFor()}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atlante
            </button>
            <button
              type="button"
              onClick={() => setIsQuizOpen(true)}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sfida Quiz
            </button>
          </nav>

          {/* Zone 3: Primary action + 1-click Light/Dark switch */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenToday}
              className="inline-flex items-center gap-1.5 sm:gap-2 h-9 px-3 sm:px-4 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              title="Apri lo spunto o la festività di oggi"
            >
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Spunto di oggi</span>
              <span className="sm:hidden">Oggi</span>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 print-hide">
        {/* Offline Mode Notice (only rendered when browser reports offline) */}
        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 px-4 py-3 rounded-xl bg-ochre-soft border border-ochre-border text-xs sm:text-sm text-ink flex items-center gap-3"
          >
            <WifiOff className="w-4 h-4 text-ochre shrink-0" aria-hidden="true" />
            <span>
              <strong>Modalità offline attiva:</strong> calendario 2026–2035, Atlante, Sfida Quiz,
              appunti e schede integrate restano pienamente consultabili.
            </span>
          </div>
        )}
        {/* Mobile Quick Access Strip (keeps Top Bar strictly 1-row / 3-zone) */}
        <div className="md:hidden mb-6 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setIsUpcomingOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5 text-accent" />
            <span>Prossime</span>
          </button>
          <button
            type="button"
            onClick={() => openAtlasFor()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-accent" />
            <span>Atlante</span>
          </button>
          <button
            type="button"
            onClick={() => setIsQuizOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-ochre" />
            <span>Sfida Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => setIsNotesOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <NotebookPen className="w-3.5 h-3.5 text-ochre" />
            <span>Appunti{notesCount > 0 ? ` (${notesCount})` : ''}</span>
          </button>
        </div>

        {/* Editorial Almanac Masthead — Asymmetric 2-Column Broadsheet Hero */}
        <section className="mb-9 pb-8 editorial-double-rule grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div>
              {/* Archival Year Folio Switcher & Almanac Edition Line */}
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                <div
                  className="inline-flex items-center bg-surface rounded-lg border border-hairline p-0.5"
                  role="group"
                  aria-label="Seleziona anno dell’almanacco"
                >
                  <button
                    type="button"
                    onClick={() => canGoPrevYear && handleYearChange(selectedYear - 1)}
                    disabled={!canGoPrevYear}
                    className="p-1 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-hover disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    title={
                      canGoPrevYear ? `Anno precedente (${selectedYear - 1})` : 'Primo anno disponibile'
                    }
                    aria-label="Anno precedente"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <label className="inline-flex items-center gap-1 px-1.5 text-accent font-semibold">
                    <span className="sr-only">Anno dell’almanacco</span>
                    <span>Edizione</span>
                    <select
                      value={selectedYear}
                      onChange={(e) => handleYearChange(Number(e.target.value))}
                      aria-label="Seleziona anno"
                      className="bg-transparent text-ink font-display font-bold text-sm tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                    >
                      {SUPPORTED_YEARS.map((y) => (
                        <option key={y} value={y} className="bg-surface text-ink font-sans">
                          {y}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => canGoNextYear && handleYearChange(selectedYear + 1)}
                    disabled={!canGoNextYear}
                    className="p-1 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-hover disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    title={
                      canGoNextYear ? `Anno successivo (${selectedYear + 1})` : 'Ultimo anno disponibile'
                    }
                    aria-label="Anno successivo"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="text-ink-muted font-medium tabular-nums">
                  8 tradizioni · {yearHolidays.length} ricorrenze · {totalDaysInYear} spunti
                  {isSelectedLeapYear ? ' (bisestile)' : ''}
                </span>

                {selectedYear !== defaultYear && (
                  <button
                    type="button"
                    onClick={() => handleYearChange(defaultYear)}
                    className="text-accent font-semibold hover:underline underline-offset-4 cursor-pointer tabular-nums"
                  >
                    Torna al {defaultYear}
                  </button>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-[2.65rem] font-semibold tracking-tight text-ink text-balance leading-[1.08]">
                Almanacco delle tradizioni e del dialogo
              </h1>
              <p className="text-sm sm:text-[15px] text-ink-secondary mt-3.5 leading-relaxed max-w-2xl">
                Uno strumento editoriale pluriennale ({MIN_CALENDAR_YEAR}–{MAX_CALENDAR_YEAR}) per
                esplorare le festività mondiali, confrontare radici e pratiche storiche e aprire
                ogni lezione con uno spunto interreligioso e un quiz.
              </p>
            </div>

            {/* Quick Search */}
            <div ref={searchContainerRef} className="w-full max-w-md relative">
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveSearchIdx(0);
                    setSearchFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (!showSearchDropdown || searchResults.length === 0) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setActiveSearchIdx((prev) => (prev + 1) % searchResults.length);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActiveSearchIdx(
                        (prev) => (prev - 1 + searchResults.length) % searchResults.length
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const chosen = searchResults[activeSearchIdx] || searchResults[0];
                      if (chosen) selectSearchHoliday(chosen);
                    }
                  }}
                  placeholder="Cerca festa, mese o tradizione..."
                  aria-label="Cerca festività, mese o tradizione religiosa"
                  aria-expanded={showSearchDropdown}
                  aria-controls="quick-search-results"
                  aria-autocomplete="list"
                  className="w-full pl-10 pr-10 py-2.5 bg-surface border border-hairline rounded-lg text-sm placeholder:text-ink-muted text-ink focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveSearchIdx(0);
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-muted hover:text-ink cursor-pointer"
                    aria-label="Cancella ricerca"
                  >
                    ✕
                  </button>
                ) : (
                  <kbd
                    className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-medium text-ink-muted border border-hairline rounded bg-surface-subtle pointer-events-none"
                    aria-hidden="true"
                  >
                    /
                  </kbd>
                )}
              </div>

              {showSearchDropdown && (
                <div
                  id="quick-search-results"
                  role="listbox"
                  className="absolute top-full left-0 right-0 mt-2 bg-surface rounded-xl shadow-xl border border-hairline overflow-hidden z-20 max-h-64 overflow-y-auto"
                >
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-4 text-xs text-ink-muted text-center">
                      Nessuna festività trovata per «{searchQuery.trim()}».
                    </div>
                  ) : (
                    <>
                      <div className="px-3.5 py-2 text-xs font-medium text-ink-muted bg-surface-subtle border-b border-hairline flex items-center justify-between tabular-nums">
                        <span>
                          {searchResults.length}{' '}
                          {searchResults.length === 1 ? 'risultato trovato' : 'risultati trovati'}
                        </span>
                        <span className="hidden sm:inline text-[11px] text-ink-muted">
                          ↑ ↓ · Invio
                        </span>
                      </div>
                      {searchResults.map((holiday, idx) => {
                        const isActive = idx === activeSearchIdx;
                        return (
                          <button
                            key={holiday.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveSearchIdx(idx)}
                            onClick={() => selectSearchHoliday(holiday)}
                            className={cn(
                              'w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs transition-colors border-b border-hairline last:border-none cursor-pointer',
                              isActive ? 'bg-accent-soft' : 'hover:bg-surface-hover'
                            )}
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-semibold text-ink">{holiday.name}</span>
                              <span className="ml-2 text-ink-muted">
                                {RELIGION_EMOJIS[holiday.religion]} {holiday.religion}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-accent tabular-nums shrink-0">
                              {format(parseISO(holiday.date), 'd MMM', { locale: it })}
                            </span>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Editorial Spotlight: Notable Same-Day Cross-Tradition Coincidence in Selected Year */}
            {spotlightCoincidence && (
              <button
                type="button"
                onClick={() =>
                  setSelectedDayData({
                    date: parseISO(spotlightCoincidence.date),
                    holidays: spotlightCoincidence.holidays,
                  })
                }
                className="w-full max-w-2xl text-left pt-3 border-t border-hairline flex items-center justify-between gap-3 text-xs group cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0 text-ink-secondary">
                  <Layers className="w-3.5 h-3.5 text-ochre shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <strong className="text-ink font-semibold">
                      Coincidenza {selectedYear} ({format(parseISO(spotlightCoincidence.date), 'd MMM', { locale: it })}):
                    </strong>{' '}
                    {spotlightCoincidence.holidays.map((h) => h.name).join(' + ')}
                  </span>
                </span>
                <span className="text-accent font-semibold group-hover:underline underline-offset-4 shrink-0 whitespace-nowrap">
                  Esplora →
                </span>
              </button>
            )}
          </div>

          {/* Right Column: Curatorial Featured Upcoming Holiday Frame */}
          <div className="lg:col-span-5 flex">
            {featuredUpcoming ? (
              <div className="relative w-full bg-surface rounded-xl border border-hairline overflow-hidden flex flex-col justify-between transition-colors">
                {/* Pigment Accent Hairline */}
                <div
                  className="h-1 w-full shrink-0"
                  style={{
                    backgroundColor: RELIGION_HEX_COLORS[featuredUpcoming.holiday.religion],
                  }}
                  aria-hidden="true"
                />

                {/* Subtle Archival Armillary Compass Ornament */}
                <svg
                  viewBox="0 0 180 180"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-10 -bottom-10 w-44 h-44 text-ink opacity-[0.045]"
                >
                  <circle cx="90" cy="90" r="78" stroke="currentColor" strokeWidth="1" />
                  <circle cx="90" cy="90" r="56" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 4" />
                  <circle cx="90" cy="90" r="30" stroke="currentColor" strokeWidth="0.75" />
                  <line x1="90" y1="6" x2="90" y2="174" stroke="currentColor" strokeWidth="0.75" />
                  <line x1="6" y1="90" x2="174" y2="90" stroke="currentColor" strokeWidth="0.75" />
                  <line x1="32" y1="32" x2="148" y2="148" stroke="currentColor" strokeWidth="0.6" />
                  <line x1="148" y1="32" x2="32" y2="148" stroke="currentColor" strokeWidth="0.6" />
                </svg>

                <div className="relative z-10 p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-ink-secondary flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-accent" />
                      <span>
                        {isCurrentRealYear ? 'In evidenza' : `Inizio anno ${selectedYear}`}
                      </span>
                    </span>
                    <span className="font-semibold text-accent tabular-nums capitalize">
                      {isCurrentRealYear
                        ? featuredUpcoming.daysAway === 0
                          ? 'Oggi'
                          : featuredUpcoming.daysAway === 1
                            ? 'Domani'
                            : `Tra ${featuredUpcoming.daysAway} giorni`
                        : format(featuredUpcoming.dateObj, 'MMMM yyyy', { locale: it })}
                    </span>
                  </div>

                  <div className="flex items-start gap-5">
                    {/* Oversized Archival Date Numeral */}
                    <div className="shrink-0 pr-5 border-r border-hairline text-center">
                      <div className="font-display text-4xl sm:text-[2.75rem] font-bold leading-none text-ink tabular-nums">
                        {format(featuredUpcoming.dateObj, 'dd')}
                      </div>
                      <div className="text-xs font-medium text-ink-muted capitalize mt-1.5">
                        {format(featuredUpcoming.dateObj, 'MMM yyyy', { locale: it })}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted capitalize">
                        {format(featuredUpcoming.dateObj, 'EEEE', { locale: it })}
                        {featuredUpcoming.isNextCycle ? ' · Prossimo ciclo' : ''}
                      </p>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-ink mt-0.5 tracking-tight leading-snug">
                        {featuredUpcoming.holiday.name}
                      </h2>
                      <p className="text-xs text-ink-secondary mt-2 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              RELIGION_HEX_COLORS[featuredUpcoming.holiday.religion],
                          }}
                          aria-hidden="true"
                        />
                        <span>
                          {RELIGION_EMOJIS[featuredUpcoming.holiday.religion]}{' '}
                          {featuredUpcoming.holiday.religion}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-hairline flex items-center justify-between">
                    <span className="text-xs text-ink-muted">Storia, pratiche e quiz</span>
                    <button
                      type="button"
                      onClick={() => {
                        const sameDayHolidays = filteredHolidays.filter(
                          (h) => h.date === featuredUpcoming.holiday.date
                        );
                        setSelectedDayData({
                          date: featuredUpcoming.dateObj,
                          holidays: sameDayHolidays,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
                    >
                      <span>Apri scheda</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full bg-surface rounded-xl border border-hairline overflow-hidden flex flex-col justify-between transition-colors">
                <div className="h-1 w-full bg-accent-solid shrink-0" aria-hidden="true" />
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-ink-secondary flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-ochre" />
                      <span>Riflessione del giorno</span>
                    </span>
                    <span className="tabular-nums capitalize">{todayFormatted}</span>
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
                      Spunto interreligioso quotidiano
                    </h2>
                    <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                      Citazione d’autore, domanda di dialogo per la classe e quiz rapido di
                      comprensione.
                    </p>
                  </div>
                  <div className="pt-3.5 border-t border-hairline flex justify-end">
                    <button
                      type="button"
                      onClick={handleOpenToday}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
                    >
                      <span>Apri spunto di oggi</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Secondary Upcoming Strip — Unified Single-Frame Architectural Broadsheet Row */}
        {secondaryUpcoming.length > 0 && (
          <section id="prossime" className="mb-9 scroll-mt-24">
            <div className="flex items-center justify-between mb-3 gap-3">
              <h2 className="text-xs font-semibold text-ink-muted flex items-center gap-2">
                <span className="font-display text-accent tabular-nums">01</span>
                <span aria-hidden="true">·</span>
                <span>A seguire in calendario</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsUpcomingOpen(true)}
                className="text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Vedi agenda completa →
              </button>
            </div>

            <div className="bg-surface rounded-xl border border-hairline grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-hairline overflow-hidden">
              {secondaryUpcoming.map(({ holiday, dateObj, daysAway, isNextCycle }) => {
                const sameDayHolidays = filteredHolidays.filter((h) => h.date === holiday.date);
                return (
                  <button
                    key={holiday.id}
                    type="button"
                    onClick={() =>
                      setSelectedDayData({ date: dateObj, holidays: sameDayHolidays })
                    }
                    className="p-4 sm:p-5 hover:bg-surface-hover text-left transition-colors cursor-pointer group flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                  >
                    <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                      <span className="capitalize">
                        {format(dateObj, 'd MMMM', { locale: it })}
                        {isCurrentRealYear && isNextCycle ? ' · Nuovo ciclo' : ''}
                      </span>
                      <span className="font-semibold text-accent capitalize">
                        {isCurrentRealYear
                          ? daysAway === 0
                            ? 'Oggi'
                            : daysAway === 1
                              ? 'Domani'
                              : `Tra ${daysAway} gg`
                          : format(dateObj, 'EEE', { locale: it })}
                      </span>
                    </div>
                    <div>
                      <div className="font-display font-semibold text-[15px] text-ink group-hover:text-accent transition-colors truncate">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-ink-muted mt-1 flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                          aria-hidden="true"
                        />
                        <span>
                          {RELIGION_EMOJIS[holiday.religion]} {holiday.religion}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar — Editorial Curatorial Control Deck */}
          <aside id="tradizioni" className="lg:w-76 shrink-0">
            <div className="bg-surface rounded-xl p-5 border border-hairline lg:sticky lg:top-24 transition-colors">
              <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-hairline">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-accent" />
                  <h2 className="text-sm font-bold text-ink">Tradizioni religiose</h2>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-ink-secondary hover:text-accent transition-colors cursor-pointer font-medium"
                  >
                    Tutte
                  </button>
                  <span className="text-border-strong" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-ink-secondary hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer font-medium"
                  >
                    Nessuna
                  </button>
                </div>
              </div>

              {/* Didactic Unit Quick Presets */}
              <div className="grid grid-cols-2 gap-1.5 mb-3 text-xs">
                <button
                  type="button"
                  onClick={selectAbrahamic}
                  className="py-1.5 px-2.5 rounded-lg bg-surface-subtle border border-hairline text-ink-secondary hover:border-accent hover:text-accent font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Cristianesimo, Ebraismo, Islam"
                >
                  Monoteismi
                </button>
                <button
                  type="button"
                  onClick={selectEastern}
                  className="py-1.5 px-2.5 rounded-lg bg-surface-subtle border border-hairline text-ink-secondary hover:border-accent hover:text-accent font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Induismo, Buddhismo, Sikhismo, Taoismo, Shintoismo"
                >
                  Orientali
                </button>
              </div>

              {/* Religions checklist */}
              <div className="space-y-1">
                {RELIGIONS.map((religion) => {
                  const isSelected = selectedReligions.has(religion);
                  const count = holidayCounts[religion] || 0;
                  return (
                    <button
                      key={religion}
                      type="button"
                      onClick={() => toggleReligion(religion)}
                      aria-pressed={isSelected}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 rounded-lg border transition-colors text-left cursor-pointer text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        isSelected
                          ? 'bg-surface-subtle border-border-strong font-semibold text-ink'
                          : 'border-transparent hover:bg-surface-hover text-ink-muted'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="text-base leading-none">{RELIGION_EMOJIS[religion]}</span>
                        <span>{religion}</span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-ink-muted tabular-nums">{count}</span>
                        <span
                          className={cn(
                            'w-2.5 h-2.5 rounded-full transition-colors',
                            isSelected ? RELIGION_COLORS[religion] : 'bg-surface-muted'
                          )}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Comparative Atlas Trigger */}
              <button
                type="button"
                onClick={() => openAtlasFor()}
                className="mt-3.5 w-full py-2.5 px-3 rounded-lg border border-hairline hover:border-accent bg-surface-subtle text-ink hover:text-accent text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-accent" />
                <span>Atlante e confronto tradizioni</span>
              </button>

              {/* Progress Summary */}
              <div className="mt-5 pt-4 border-t border-hairline">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold text-ink-secondary flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-accent" />
                    <span>Diario di esplorazione</span>
                  </h3>
                  {(exploredDates.size > 0 || quizStats.answered > 0 || notesCount > 0) &&
                    (!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="text-[11px] text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                        title="Azzera progressi e appunti salvati"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Azzera</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            resetProgress();
                            setConfirmReset(false);
                          }}
                          className="font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Conferma
                        </button>
                        <span className="text-border-strong" aria-hidden="true">
                          /
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Annulla
                        </button>
                      </div>
                    ))}
                </div>

                {/* Subtle Exploration Progress Bar */}
                <div
                  className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden mb-3"
                  aria-hidden="true"
                >
                  <div
                    className="h-full w-full bg-accent-solid origin-left transition-transform duration-300"
                    style={{ transform: `scaleX(${explorationRatio})` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-ink-secondary tabular-nums py-1">
                  <span>Giorni esplorati ({selectedYear})</span>
                  <strong className="text-ink">
                    {exploredInSelectedYear}
                    {exploredDates.size > exploredInSelectedYear
                      ? ` (${exploredDates.size} tot.)`
                      : ''}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-secondary tabular-nums py-1">
                  <span>Quiz completati</span>
                  <strong className="text-ink">
                    {quizStats.correct}/{quizStats.answered}
                    {quizStats.answered > 0 ? ` (${quizAccuracy}%)` : ''}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-secondary tabular-nums py-1">
                  <span>Appunti salvati</span>
                  <strong className="text-ink">{notesCount}</strong>
                </div>

                <div className="mt-3.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => setIsQuizOpen(true)}
                    className="w-full py-2 px-3 rounded-lg bg-surface-muted hover:bg-accent-soft text-ink hover:text-accent text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-ochre" />
                    <span>Avvia Sfida Quiz per la classe</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNotesOpen(true)}
                    className="w-full py-2 px-3 rounded-lg border border-hairline hover:border-ochre text-ink-secondary hover:text-ink text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <NotebookPen className="w-3.5 h-3.5 text-ochre" />
                    <span>Quaderno appunti{notesCount > 0 ? ` (${notesCount})` : ''}</span>
                  </button>
                </div>

                {/* Optional Teacher Cloud Sync (Offline-first with local fallback) */}
                {authReady && (
                  <div className="mt-3.5 pt-3 border-t border-hairline">
                    {user ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-ink truncate">
                            {cloudSyncStatus === 'syncing' ? (
                              <Loader2 className="w-3.5 h-3.5 text-accent animate-spin shrink-0" />
                            ) : (
                              <CloudCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            <span className="truncate" title={user.email || user.displayName || 'Account docente'}>
                              {user.displayName || user.email || 'Docente'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => void signOutUser()}
                            className="inline-flex items-center gap-1 text-ink-muted hover:text-ink transition-colors cursor-pointer shrink-0"
                            title="Disconnetti sincronizzazione cloud (i dati restano salvati localmente)"
                          >
                            <LogOut className="w-3 h-3" />
                            <span>Esci</span>
                          </button>
                        </div>
                        <p className="text-[11px] text-ink-muted">
                          {cloudSyncError ||
                            (cloudSyncStatus === 'syncing'
                              ? 'Sincronizzazione in corso…'
                              : 'Appunti e progressi sincronizzati tra dispositivi')}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => void signInWithGoogle()}
                          disabled={isSigningIn || isOffline}
                          className="w-full py-2 px-3 rounded-lg border border-hairline hover:border-accent-border bg-surface-subtle text-ink-secondary hover:text-accent text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          title="Accedi con Google per sincronizzare appunti e progressi tra LIM, casa e tablet"
                        >
                          {isSigningIn ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Cloud className="w-3.5 h-3.5 text-accent" />
                          )}
                          <span>Sincronizza con Google</span>
                        </button>
                        {authError && (
                          <p className="text-[11px] text-ochre leading-snug">{authError}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Visual Legend */}
              <div className="mt-5 pt-4 border-t border-hairline">
                <div className="flex items-center justify-between mb-2.5 text-xs">
                  <h3 className="font-semibold text-ink-secondary">Legenda</h3>
                  <span className="text-ink-muted tabular-nums">
                    {filteredHolidays.length} visibili
                  </span>
                </div>
                <div className="space-y-2 text-xs text-ink-secondary">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#1E40AF] text-white font-bold flex items-center justify-center text-[10px] shrink-0 tabular-nums">
                      12
                    </span>
                    <span>Festività singola</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{
                        background:
                          'conic-gradient(#BE123C 0% 33%, #047857 33% 66%, #1E40AF 66% 100%)',
                      }}
                      className="w-5 h-5 rounded-full text-white font-bold flex items-center justify-center text-[10px] shrink-0 tabular-nums"
                    >
                      3
                    </span>
                    <span>Festività sovrapposte</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full border border-border-strong text-ink-secondary flex items-center justify-center text-[10px] shrink-0 font-medium tabular-nums">
                      24
                    </span>
                    <span>Spunto quotidiano</span>
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <span className="w-5 h-5 flex items-center justify-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    </span>
                    <span>Esplorato · Con appunto</span>
                  </div>
                </div>
              </div>

              {/* Info Note */}
              <div className="mt-5 p-3.5 bg-surface-subtle rounded-lg border border-hairline flex gap-2.5 text-ink-secondary text-xs leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                <p>
                  Strumento di educazione interculturale per IRC, storia e cittadinanza attiva.
                </p>
              </div>
            </div>
          </aside>

          {/* Main Content — Calendar View */}
          <div id="calendario" className="flex-1 min-w-0 scroll-mt-24">
            {selectedReligions.size === 0 && (
              <div className="mb-6 p-4 rounded-xl bg-ochre-soft border border-ochre-border flex items-center justify-between gap-4 text-ink text-sm">
                <span>
                  Nessuna tradizione selezionata: tutte le date mostrano lo spunto quotidiano.
                </span>
                <button
                  type="button"
                  onClick={selectAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-solid hover:bg-accent-solid-hover text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Mostra tutte</span>
                </button>
              </div>
            )}

            <motion.div
              key={selectedYear}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Calendar
                year={selectedYear}
                onYearChange={handleYearChange}
                holidays={filteredHolidays}
                onDayClick={handleCalendarDayClick}
                period={calendarPeriod}
                onPeriodChange={setCalendarPeriod}
                activeMonthFilter={calendarMonthFilter}
                onActiveMonthFilterChange={setCalendarMonthFilter}
                onlyOverlaps={calendarOnlyOverlaps}
                onOnlyOverlapsChange={setCalendarOnlyOverlaps}
                onPrintPlan={() => window.print()}
              />
            </motion.div>
          </div>
        </div>
      </main>

      {/* Editorial Colophon Footer */}
      <footer className="border-t border-hairline mt-12 print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display font-semibold text-ink">EduReligioni</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Almanacco interreligioso didattico {MIN_CALENDAR_YEAR}–{MAX_CALENDAR_YEAR}
            </span>
            <span className="hidden lg:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden lg:inline">
              Scorciatoie:{' '}
              <kbd className="font-sans font-semibold text-ink-secondary">/</kbd> cerca ·{' '}
              <kbd className="font-sans font-semibold text-ink-secondary">← →</kbd> cambia giorno o
              tradizione ·{' '}
              <kbd className="font-sans font-semibold text-ink-secondary">Esc</kbd> chiudi
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium text-ink-secondary">
            <button
              type="button"
              onClick={() => openAtlasFor()}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Atlante
            </button>
            <button
              type="button"
              onClick={() => setIsQuizOpen(true)}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Sfida Quiz
            </button>
            <button
              type="button"
              onClick={() => setIsNotesOpen(true)}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Quaderno
            </button>
            <a href="#top" className="hover:text-accent transition-colors">
              Torna su ↑
            </a>
          </div>
        </div>
      </footer>

      {/* Lazy-loaded Modals */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {selectedDayData && (
            <HolidayModal
              date={selectedDayData.date}
              holidays={selectedDayData.holidays}
              onClose={() => setSelectedDayData(null)}
              onNavigateDay={handleNavigateModalDay}
              onJumpToDate={handleJumpToDate}
              onOpenAtlas={(religion) => {
                setSelectedDayData(null);
                openAtlasFor(religion);
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isQuizOpen && <QuizChallengeModal onClose={() => setIsQuizOpen(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {isAtlasOpen && (
            <TraditionsAtlasModal
              year={selectedYear}
              initialReligion={atlasInitialReligion}
              onClose={() => setIsAtlasOpen(false)}
              onSelectHoliday={(date, holidays) => {
                setIsAtlasOpen(false);
                handleYearChange(date.getFullYear());
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isNotesOpen && (
            <NotesNotebookModal
              selectedYear={selectedYear}
              onClose={() => setIsNotesOpen(false)}
              onOpenDate={(date, holidays) => {
                setIsNotesOpen(false);
                handleYearChange(date.getFullYear());
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isUpcomingOpen && (
            <UpcomingHolidaysModal
              year={selectedYear}
              filteredHolidays={filteredHolidays}
              hasActiveFilter={selectedReligions.size < RELIGIONS.length}
              onClose={() => setIsUpcomingOpen(false)}
              onSelectHoliday={(date, holidays) => {
                setIsUpcomingOpen(false);
                handleYearChange(date.getFullYear());
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>
      {/* Multi-page Printable Annual/Period Study Plan (active when no modal is open) */}
      {!selectedDayData && !isQuizOpen && !isAtlasOpen && !isNotesOpen && !isUpcomingOpen && (
        <PrintableStudyPlan
          year={selectedYear}
          period={calendarPeriod}
          activeMonthFilter={calendarMonthFilter}
          onlyOverlaps={calendarOnlyOverlaps}
          selectedReligions={selectedReligions}
          holidays={filteredHolidays}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ProgressProvider>
            <MainApp />
          </ProgressProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
