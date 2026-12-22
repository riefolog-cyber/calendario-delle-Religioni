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
} from 'lucide-react';
import { Calendar } from './components/Calendar';
import { ThemeToggle } from './components/ThemeToggle';
import { ThemeProvider } from './context/ThemeContext';
import { ProgressProvider, useProgress } from './context/ProgressContext';
import {
  HOLIDAYS_2026,
  Holiday,
  Religion,
  RELIGIONS,
  RELIGION_COLORS,
  RELIGION_BORDER_COLORS,
  RELIGION_HEX_COLORS,
  RELIGION_EMOJIS,
  getUpcomingHolidays,
} from './data/holidays';
import { cn } from './lib/utils';
import { parseISO, isSameDay, format, addDays, isValid } from 'date-fns';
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

const HASH_DATE_PATTERN = /^#(2026-\d{2}-\d{2})$/;

function parseDateFromHash(hash: string): Date | null {
  const match = HASH_DATE_PATTERN.exec(hash);
  if (!match) return null;
  const parsed = parseISO(match[1]);
  if (!isValid(parsed) || parsed.getFullYear() !== 2026) return null;
  return parsed;
}

function MainApp() {
  const [selectedReligions, setSelectedReligions] = useState<Set<Religion>>(new Set(RELIGIONS));
  const [selectedDayData, setSelectedDayData] = useState<{
    date: Date;
    holidays: Holiday[];
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const hashDate = parseDateFromHash(window.location.hash);
    if (!hashDate) return null;
    const dayHolidays = HOLIDAYS_2026.filter((h) => isSameDay(parseISO(h.date), hashDate));
    return { date: hashDate, holidays: dayHolidays };
  });
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isAtlasOpen, setIsAtlasOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const { exploredDates, quizStats, notesCount, resetProgress } = useProgress();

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

  // Sync URL hash (#2026-MM-DD) when opening/navigating/closing a day modal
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

  // Support external hash changes (e.g., pasted deep link)
  useEffect(() => {
    const handleHashChange = () => {
      const hashDate = parseDateFromHash(window.location.hash);
      if (hashDate) {
        const dayHolidays = HOLIDAYS_2026.filter((h) => isSameDay(parseISO(h.date), hashDate));
        setSelectedDayData({ date: hashDate, holidays: dayHolidays });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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

  // Count holidays per religion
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
    HOLIDAYS_2026.forEach((h) => {
      counts[h.religion] = (counts[h.religion] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredHolidays = useMemo(() => {
    return HOLIDAYS_2026.filter((h) => selectedReligions.has(h.religion));
  }, [selectedReligions]);

  // Search results for holiday search bar (supports holiday name, tradition, and Italian month name)
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return HOLIDAYS_2026.filter((h) => {
      const monthLabel = format(parseISO(h.date), 'MMMM', { locale: it }).toLowerCase();
      return (
        h.name.toLowerCase().includes(query) ||
        h.religion.toLowerCase().includes(query) ||
        monthLabel.includes(query)
      );
    });
  }, [searchQuery]);

  // Upcoming holidays from today (clamped to 2026 calendar year)
  const upcomingHolidays = useMemo(() => {
    const now = new Date();
    const refDate = new Date(2026, now.getMonth(), now.getDate());
    return getUpcomingHolidays(refDate, filteredHolidays, 4);
  }, [filteredHolidays]);

  const featuredUpcoming = upcomingHolidays[0] || null;
  const secondaryUpcoming = upcomingHolidays.slice(1, 4);

  const openDateInModal = useCallback(
    (targetDate: Date) => {
      const dayHolidays = filteredHolidays.filter((h) =>
        isSameDay(parseISO(h.date), targetDate)
      );
      setSelectedDayData({ date: targetDate, holidays: dayHolidays });
    },
    [filteredHolidays]
  );

  const handleOpenToday = () => {
    const now = new Date();
    const today2026 = new Date(2026, now.getMonth(), now.getDate());
    openDateInModal(today2026);
  };

  const handleNavigateModalDay = useCallback(
    (offset: number) => {
      if (!selectedDayData) return;
      const nextDate = addDays(selectedDayData.date, offset);
      if (nextDate.getFullYear() !== 2026) return;
      openDateInModal(nextDate);
    },
    [selectedDayData, openDateInModal]
  );

  const quizAccuracy =
    quizStats.answered > 0
      ? Math.round((quizStats.correct / quizStats.answered) * 100)
      : 0;

  const showSearchDropdown = searchFocused && searchQuery.trim().length > 0;
  const todayFormatted = useMemo(() => {
    const now = new Date();
    return format(new Date(2026, now.getMonth(), now.getDate()), 'd MMMM yyyy', { locale: it });
  }, []);

  return (
    <div className="min-h-screen bg-[#F9F7F2] dark:bg-[#11100E] font-sans text-stone-900 dark:text-stone-100 transition-colors duration-200">
      {/* Accessible Skip Link */}
      <a
        href="#calendario"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#1D3B8B] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Salta al calendario
      </a>

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#F9F7F2]/92 dark:bg-[#11100E]/92 backdrop-blur-md border-b border-stone-200/90 dark:border-stone-800 print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#calendario"
            className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
          >
            EduReligioni
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-300"
            aria-label="Navigazione principale"
          >
            <button
              type="button"
              onClick={() => setIsUpcomingOpen(true)}
              className="hover:text-stone-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prossime festività
            </button>
            <button
              type="button"
              onClick={scrollToCalendar}
              className="hover:text-stone-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Calendario 2026
            </button>
            <button
              type="button"
              onClick={() => setIsAtlasOpen(true)}
              className="hover:text-stone-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atlante
            </button>
            <button
              type="button"
              onClick={() => setIsQuizOpen(true)}
              className="hover:text-stone-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sfida Quiz
            </button>
          </nav>

          {/* Zone 3: Primary action + Theme toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleOpenToday}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D3B8B] hover:bg-[#162D6B] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Apri lo spunto o la festività di oggi"
            >
              <Sun className="w-4 h-4 text-amber-300" />
              <span>Spunto di oggi</span>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 print-hide">
        {/* Mobile Quick Access Strip (keeps Top Bar strictly 1-row / 3-zone) */}
        <div className="md:hidden mb-6 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setIsUpcomingOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1A1815] border border-stone-200/90 dark:border-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
            <span>Prossime</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAtlasOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1A1815] border border-stone-200/90 dark:border-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
            <span>Atlante</span>
          </button>
          <button
            type="button"
            onClick={() => setIsQuizOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1A1815] border border-stone-200/90 dark:border-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Sfida Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => setIsNotesOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#1A1815] border border-stone-200/90 dark:border-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <NotebookPen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Appunti{notesCount > 0 ? ` (${notesCount})` : ''}</span>
          </button>
        </div>
        {/* Editorial Almanac Masthead (2-column balanced layout) */}
        <section className="mb-8 pb-8 border-b border-stone-200/90 dark:border-stone-800 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#1D3B8B] dark:text-blue-400 mb-2">
                Anno scolastico 2026 · Educazione interreligiosa
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 dark:text-stone-100 text-balance leading-[1.12]">
                Almanacco delle tradizioni e del dialogo
              </h1>
              <p className="text-sm sm:text-[15px] text-stone-600 dark:text-stone-400 mt-3 leading-relaxed max-w-2xl">
                Esplora le ricorrenze delle otto principali tradizioni religiose con approfondimenti
                storici, pratiche, collegamenti interdisciplinari e spunti quotidiani con quiz per la
                classe.
              </p>
            </div>

            {/* Quick Search */}
            <div ref={searchContainerRef} className="w-full max-w-md relative">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Cerca festa, mese o tradizione (/)..."
                  aria-label="Cerca festività, mese o tradizione religiosa"
                  className="w-full pl-10 pr-8 py-2.5 bg-white dark:bg-[#1A1815] border border-stone-200/90 dark:border-stone-800 rounded-xl text-sm placeholder:text-stone-400 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#1D3B8B] dark:focus:ring-blue-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                    aria-label="Cancella ricerca"
                  >
                    ✕
                  </button>
                )}
              </div>

              {showSearchDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1A1815] rounded-xl shadow-xl border border-stone-200/90 dark:border-stone-800 overflow-hidden z-20 max-h-64 overflow-y-auto">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-4 text-xs text-stone-500 dark:text-stone-400 text-center">
                      Nessuna festività trovata per «{searchQuery.trim()}».
                    </div>
                  ) : (
                    <>
                      <div className="px-3 py-2 text-xs font-medium text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-[#141210] border-b border-stone-200/80 dark:border-stone-800 tabular-nums">
                        {searchResults.length}{' '}
                        {searchResults.length === 1 ? 'risultato trovato' : 'risultati trovati'}
                      </div>
                      {searchResults.map((holiday) => (
                        <button
                          key={holiday.id}
                          type="button"
                          onClick={() => {
                            const dateObj = parseISO(holiday.date);
                            const dayHolidays = HOLIDAYS_2026.filter(
                              (h) => h.date === holiday.date
                            );
                            setSelectedDayData({ date: dateObj, holidays: dayHolidays });
                            setSearchQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-stone-50 dark:hover:bg-stone-800/70 flex items-center justify-between text-xs transition-colors border-b border-stone-100 dark:border-stone-800/60 last:border-none cursor-pointer"
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {holiday.name}
                            </span>
                            <span className="ml-2 text-stone-500 dark:text-stone-400">
                              {RELIGION_EMOJIS[holiday.religion]} {holiday.religion}
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-[#1D3B8B] dark:text-blue-400 tabular-nums shrink-0">
                            {format(parseISO(holiday.date), 'd MMM', { locale: it })}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Featured Upcoming Holiday Focal Anchor */}
          <div className="lg:col-span-5 flex">
            {featuredUpcoming ? (
              <div className="w-full bg-white dark:bg-[#1A1815] rounded-2xl p-6 border border-stone-200/90 dark:border-stone-800 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
                    <span>Prossima ricorrenza</span>
                  </span>
                  <span className="font-semibold text-[#1D3B8B] dark:text-blue-400 tabular-nums">
                    {featuredUpcoming.daysAway === 0
                      ? 'Oggi'
                      : featuredUpcoming.daysAway === 1
                        ? 'Domani'
                        : `Tra ${featuredUpcoming.daysAway} giorni`}
                  </span>
                </div>

                <div>
                  <p className="font-display text-sm text-stone-500 dark:text-stone-400 capitalize tabular-nums">
                    {format(featuredUpcoming.dateObj, 'EEEE d MMMM yyyy', { locale: it })}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-stone-100 mt-1 tracking-tight">
                    {featuredUpcoming.holiday.name}
                  </h2>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-2 flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: RELIGION_HEX_COLORS[featuredUpcoming.holiday.religion],
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      {RELIGION_EMOJIS[featuredUpcoming.holiday.religion]}{' '}
                      {featuredUpcoming.holiday.religion}
                    </span>
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    Scheda storia, riti e quiz
                  </span>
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
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3B8B] dark:text-blue-400 hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>Apri scheda</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full bg-white dark:bg-[#1A1815] rounded-2xl p-6 border border-stone-200/90 dark:border-stone-800 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Riflessione del giorno</span>
                  </span>
                  <span className="tabular-nums capitalize">{todayFormatted}</span>
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                    Spunto interreligioso quotidiano
                  </h2>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-1.5 leading-relaxed">
                    Citazione d’autore, domanda di dialogo per la classe e quiz rapido di
                    comprensione.
                  </p>
                </div>
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end">
                  <button
                    type="button"
                    onClick={handleOpenToday}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3B8B] dark:text-blue-400 hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>Apri spunto di oggi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Secondary Upcoming Holidays Strip (next 3 after featured, zero duplication) */}
        {secondaryUpcoming.length > 0 && (
          <section id="prossime" className="mb-8 scroll-mt-24">
            <div className="flex items-center justify-between mb-3 gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                A seguire in calendario
              </h2>
              <button
                type="button"
                onClick={() => setIsUpcomingOpen(true)}
                className="text-xs font-semibold text-[#1D3B8B] dark:text-blue-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Vedi agenda completa →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {secondaryUpcoming.map(({ holiday, dateObj, daysAway, isNextCycle }) => {
                const sameDayHolidays = filteredHolidays.filter((h) => h.date === holiday.date);
                return (
                  <button
                    key={holiday.id}
                    type="button"
                    onClick={() =>
                      setSelectedDayData({ date: dateObj, holidays: sameDayHolidays })
                    }
                    className="bg-white dark:bg-[#1A1815] p-4 rounded-2xl border border-stone-200/90 dark:border-stone-800 hover:border-[#1D3B8B] dark:hover:border-blue-500 text-left transition-colors cursor-pointer group flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      <span className="capitalize">
                        {format(dateObj, 'd MMMM', { locale: it })}
                        {isNextCycle ? ' · Nuovo ciclo' : ''}
                      </span>
                      <span className="font-semibold text-[#1D3B8B] dark:text-blue-400">
                        {daysAway === 0
                          ? 'Oggi'
                          : daysAway === 1
                            ? 'Domani'
                            : `Tra ${daysAway} gg`}
                      </span>
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-stone-900 dark:text-stone-100 group-hover:text-[#1D3B8B] dark:group-hover:text-blue-400 transition-colors truncate">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-1.5">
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
          {/* Sidebar - Filters, Progress & Legend */}
          <aside id="tradizioni" className="lg:w-76 shrink-0 space-y-6">
            <div className="bg-white dark:bg-[#1A1815] rounded-2xl p-5 border border-stone-200/90 dark:border-stone-800 lg:sticky lg:top-24 transition-colors">
              <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-[#1D3B8B] dark:text-blue-400" />
                  <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    Tradizioni religiose
                  </h2>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-stone-600 dark:text-stone-400 hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer font-medium"
                  >
                    Tutte
                  </button>
                  <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-stone-600 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors cursor-pointer font-medium"
                  >
                    Nessuna
                  </button>
                </div>
              </div>

              {/* Didactic Unit Quick Presets */}
              <div className="flex items-center gap-1.5 mb-3 text-[11px]">
                <button
                  type="button"
                  onClick={selectAbrahamic}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-[#F9F7F2] dark:bg-[#141210] border border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:border-[#1D3B8B] dark:hover:border-blue-400 hover:text-[#1D3B8B] dark:hover:text-blue-300 font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Cristianesimo, Ebraismo, Islam"
                >
                  Monoteismi
                </button>
                <button
                  type="button"
                  onClick={selectEastern}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-[#F9F7F2] dark:bg-[#141210] border border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:border-[#1D3B8B] dark:hover:border-blue-400 hover:text-[#1D3B8B] dark:hover:text-blue-300 font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Induismo, Buddhismo, Sikhismo, Taoismo, Shintoismo"
                >
                  Tradizioni orientali
                </button>
              </div>

              {/* Religions checklist */}
              <div className="space-y-1.5">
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
                        'w-full flex items-center justify-between px-3 py-2 rounded-xl border transition-colors text-left cursor-pointer text-xs sm:text-sm',
                        isSelected
                          ? cn(
                              RELIGION_BORDER_COLORS[religion],
                              'bg-[#F9F7F2] dark:bg-[#141210] font-semibold text-stone-900 dark:text-stone-100'
                            )
                          : 'border-transparent hover:bg-stone-50 dark:hover:bg-stone-800/40 text-stone-500 dark:text-stone-400'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="text-base leading-none">{RELIGION_EMOJIS[religion]}</span>
                        <span>{religion}</span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          {count}
                        </span>
                        <span
                          className={cn(
                            'w-3 h-3 rounded-full transition-colors',
                            isSelected
                              ? RELIGION_COLORS[religion]
                              : 'bg-stone-200 dark:bg-stone-700'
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
                onClick={() => setIsAtlasOpen(true)}
                className="mt-3 w-full py-2.5 px-3 rounded-xl border border-stone-200/90 dark:border-stone-800 hover:border-[#1D3B8B] dark:hover:border-blue-500 bg-[#F9F7F2] dark:bg-[#141210] text-stone-800 dark:text-stone-200 hover:text-[#1D3B8B] dark:hover:text-blue-400 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
                <span>Atlante e confronto tradizioni</span>
              </button>

              {/* Progress Summary */}
              <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
                    <span>Diario di esplorazione</span>
                  </h3>
                  {(exploredDates.size > 0 || quizStats.answered > 0 || notesCount > 0) &&
                    (!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="text-[11px] text-stone-400 hover:text-rose-700 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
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
                          className="font-semibold text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Conferma
                        </button>
                        <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">
                          /
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                        >
                          Annulla
                        </button>
                      </div>
                    ))}
                </div>

                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 tabular-nums py-1">
                  <span>Giorni esplorati</span>
                  <strong className="text-stone-900 dark:text-stone-100">
                    {exploredDates.size}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 tabular-nums py-1">
                  <span>Quiz completati</span>
                  <strong className="text-stone-900 dark:text-stone-100">
                    {quizStats.correct}/{quizStats.answered}
                    {quizStats.answered > 0 ? ` (${quizAccuracy}%)` : ''}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 tabular-nums py-1">
                  <span>Appunti salvati</span>
                  <strong className="text-stone-900 dark:text-stone-100">{notesCount}</strong>
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setIsQuizOpen(true)}
                    className="w-full py-2 px-3 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-[#EFF3FA] dark:hover:bg-blue-950/50 text-stone-800 dark:text-stone-200 hover:text-[#1D3B8B] dark:hover:text-blue-300 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Avvia Sfida Quiz per la classe</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNotesOpen(true)}
                    className="w-full py-2 px-3 rounded-xl border border-stone-200/90 dark:border-stone-800 hover:border-amber-500 dark:hover:border-amber-500 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <NotebookPen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>
                      Quaderno appunti{notesCount > 0 ? ` (${notesCount})` : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Visual Legend */}
              <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800">
                <div className="flex items-center justify-between mb-2.5 text-xs">
                  <h3 className="font-semibold text-stone-700 dark:text-stone-300">Legenda</h3>
                  <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                    {filteredHolidays.length} visibili
                  </span>
                </div>
                <div className="space-y-2 text-xs text-stone-600 dark:text-stone-400">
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
                    <span className="w-5 h-5 rounded-full border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 flex items-center justify-center text-[10px] shrink-0 font-medium tabular-nums">
                      24
                    </span>
                    <span>Spunto quotidiano</span>
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <span className="w-5 h-5 flex items-center justify-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
                    </span>
                    <span>Esplorato · Con appunto</span>
                  </div>
                </div>
              </div>

              {/* Info Note */}
              <div className="mt-5 p-3.5 bg-[#F9F7F2] dark:bg-[#141210] rounded-xl border border-stone-200/80 dark:border-stone-800 flex gap-2.5 text-stone-600 dark:text-stone-400 text-xs leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1D3B8B] dark:text-blue-400" />
                <p>
                  Strumento di educazione interculturale per IRC, storia e cittadinanza attiva.
                </p>
              </div>
            </div>
          </aside>

          {/* Main Content - Calendar View */}
          <div id="calendario" className="flex-1 min-w-0 scroll-mt-24">
            {selectedReligions.size === 0 && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/50 flex items-center justify-between gap-4 text-amber-950 dark:text-amber-200 text-sm">
                <span>
                  Nessuna tradizione selezionata: tutte le date mostrano lo spunto quotidiano.
                </span>
                <button
                  type="button"
                  onClick={selectAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Mostra tutte</span>
                </button>
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Calendar
                year={2026}
                holidays={filteredHolidays}
                onDayClick={(date, holidays) => setSelectedDayData({ date, holidays })}
              />
            </motion.div>
          </div>
        </div>
      </main>

      {/* Editorial Colophon Footer */}
      <footer className="border-t border-stone-200/90 dark:border-stone-800 mt-10 print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display font-semibold text-stone-800 dark:text-stone-200">
              EduReligioni
            </span>
            <span aria-hidden="true">·</span>
            <span>Almanacco interreligioso didattico 2026</span>
            <span className="hidden lg:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden lg:inline">
              Scorciatoie: <kbd className="font-sans font-semibold text-stone-700 dark:text-stone-300">/</kbd> cerca ·{' '}
              <kbd className="font-sans font-semibold text-stone-700 dark:text-stone-300">← →</kbd> cambia giorno ·{' '}
              <kbd className="font-sans font-semibold text-stone-700 dark:text-stone-300">Esc</kbd> chiudi
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
            <button
              type="button"
              onClick={() => setIsAtlasOpen(true)}
              className="hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Atlante
            </button>
            <button
              type="button"
              onClick={() => setIsQuizOpen(true)}
              className="hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Sfida Quiz
            </button>
            <button
              type="button"
              onClick={() => setIsNotesOpen(true)}
              className="hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Quaderno
            </button>
            <a
              href="#top"
              className="hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors"
            >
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
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isQuizOpen && <QuizChallengeModal onClose={() => setIsQuizOpen(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {isAtlasOpen && (
            <TraditionsAtlasModal
              onClose={() => setIsAtlasOpen(false)}
              onSelectHoliday={(date, holidays) => {
                setIsAtlasOpen(false);
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isNotesOpen && (
            <NotesNotebookModal
              onClose={() => setIsNotesOpen(false)}
              onOpenDate={(date, holidays) => {
                setIsNotesOpen(false);
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isUpcomingOpen && (
            <UpcomingHolidaysModal
              filteredHolidays={filteredHolidays}
              hasActiveFilter={selectedReligions.size < RELIGIONS.length}
              onClose={() => setIsUpcomingOpen(false)}
              onSelectHoliday={(date, holidays) => {
                setIsUpcomingOpen(false);
                setSelectedDayData({ date, holidays });
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ProgressProvider>
        <MainApp />
      </ProgressProvider>
    </ThemeProvider>
  );
}
