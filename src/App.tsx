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
  Download,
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
import { parseISO, isSameDay, format, addDays } from 'date-fns';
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

function MainApp() {
  const [selectedReligions, setSelectedReligions] = useState<Set<Religion>>(new Set(RELIGIONS));
  const [selectedDayData, setSelectedDayData] = useState<{
    date: Date;
    holidays: Holiday[];
  } | null>(null);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isAtlasOpen, setIsAtlasOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const { exploredDates, quizStats, notesCount, getAllNotesSorted, resetProgress } = useProgress();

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
  const clearAll = () => setSelectedReligions(new Set());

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
      if (selectedDayData || isQuizOpen || isAtlasOpen) return;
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
  }, [searchQuery, searchFocused, selectedDayData, isQuizOpen, isAtlasOpen]);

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

  const handleExportNotes = () => {
    const sortedNotes = getAllNotesSorted();
    if (sortedNotes.length === 0) return;

    const lines = [
      'EDURELIGIONI 2026 — APPUNTI PER LA LEZIONE',
      '==========================================',
      '',
    ];

    sortedNotes.forEach(({ dateKey, text }) => {
      const dateLabel = format(parseISO(dateKey), 'EEEE d MMMM yyyy', { locale: it });
      const dayHolidays = HOLIDAYS_2026.filter((h) => h.date === dateKey);
      const header =
        dayHolidays.length > 0
          ? `${dateLabel.toUpperCase()} · ${dayHolidays.map((h) => `${h.name} (${h.religion})`).join(' + ')}`
          : `${dateLabel.toUpperCase()} · Spunto interreligioso quotidiano`;
      lines.push(header);
      lines.push('-'.repeat(Math.min(header.length, 60)));
      lines.push(text.trim());
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'appunti-edureligioni-2026.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const quizAccuracy =
    quizStats.answered > 0
      ? Math.round((quizStats.correct / quizStats.answered) * 100)
      : 0;

  const showSearchDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#calendario"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            EduReligioni
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
            aria-label="Navigazione principale"
          >
            <a
              href="#prossime"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Prossime festività
            </a>
            <a
              href="#calendario"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Calendario 2026
            </a>
            <button
              type="button"
              onClick={() => setIsAtlasOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atlante
            </button>
            <button
              type="button"
              onClick={() => setIsQuizOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sfida Quiz
            </button>
          </nav>

          {/* Zone 3: Primary action + Theme toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleOpenToday}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Apri lo spunto o la festività di oggi"
            >
              <Sun className="w-4 h-4 text-amber-200" />
              <span>Spunto di oggi</span>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-hide">
        {/* Intro & Search Row */}
        <section className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-1.5">
              Anno scolastico 2026 · Educazione interreligiosa
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Calendario delle tradizioni e spunti quotidiani
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              Seleziona una data evidenziata per approfondire storia, riti e simboli, oppure
              qualsiasi altra giornata per una riflessione interreligiosa con quiz per la classe.
            </p>
          </div>

          {/* Quick Search */}
          <div ref={searchContainerRef} className="w-full md:w-80 relative shrink-0">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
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
                className="w-full pl-10 pr-8 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm placeholder:text-slate-400 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Cancella ricerca"
                >
                  ✕
                </button>
              )}
            </div>

            {showSearchDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden z-20 max-h-64 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                    Nessuna festività trovata per «{searchQuery.trim()}».
                  </div>
                ) : (
                  <>
                    <div className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 tabular-nums">
                      {searchResults.length}{' '}
                      {searchResults.length === 1 ? 'risultato trovato' : 'risultati trovati'}
                    </div>
                    {searchResults.map((holiday) => (
                      <button
                        key={holiday.id}
                        type="button"
                        onClick={() => {
                          const dateObj = parseISO(holiday.date);
                          const dayHolidays = HOLIDAYS_2026.filter((h) => h.date === holiday.date);
                          setSelectedDayData({ date: dateObj, holidays: dayHolidays });
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between text-xs transition-colors border-b border-slate-100 dark:border-slate-800/50 last:border-none cursor-pointer"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {holiday.name}
                          </span>
                          <span className="ml-2 text-slate-500 dark:text-slate-400">
                            {RELIGION_EMOJIS[holiday.religion]} {holiday.religion}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0">
                          {format(parseISO(holiday.date), 'd MMM', { locale: it })}
                        </span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Upcoming Holidays Strip */}
        {upcomingHolidays.length > 0 && (
          <section id="prossime" className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Prossime ricorrenze in calendario</span>
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Pianificazione rapida per la classe
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {upcomingHolidays.map(({ holiday, dateObj, daysAway }) => {
                const sameDayHolidays = filteredHolidays.filter((h) => h.date === holiday.date);
                return (
                  <button
                    key={holiday.id}
                    type="button"
                    onClick={() => setSelectedDayData({ date: dateObj, holidays: sameDayHolidays })}
                    className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 text-left transition-colors cursor-pointer group flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{format(dateObj, 'd MMMM', { locale: it })}</span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {daysAway === 0
                          ? 'Oggi'
                          : daysAway === 1
                            ? 'Domani'
                            : `Tra ${daysAway} gg`}
                      </span>
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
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
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 lg:sticky lg:top-24 transition-colors">
              <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Tradizioni religiose
                  </h2>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer font-medium"
                  >
                    Tutte
                  </button>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer font-medium"
                  >
                    Nessuna
                  </button>
                </div>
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
                              'bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-900 dark:text-slate-100'
                            )
                          : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-500 dark:text-slate-400'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="text-base leading-none">{RELIGION_EMOJIS[religion]}</span>
                        <span>{religion}</span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {count}
                        </span>
                        <span
                          className={cn(
                            'w-3 h-3 rounded-full transition-colors',
                            isSelected
                              ? RELIGION_COLORS[religion]
                              : 'bg-slate-200 dark:bg-slate-700'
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
                className="mt-3 w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Atlante delle 8 tradizioni</span>
              </button>

              {/* Progress Summary */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Diario di esplorazione</span>
                  </h3>
                  {(exploredDates.size > 0 || quizStats.answered > 0 || notesCount > 0) &&
                    (!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="text-[11px] text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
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
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                          /
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          Annulla
                        </button>
                      </div>
                    ))}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums py-1">
                  <span>Giorni esplorati</span>
                  <strong className="text-slate-900 dark:text-white">{exploredDates.size}</strong>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums py-1">
                  <span>Quiz completati</span>
                  <strong className="text-slate-900 dark:text-white">
                    {quizStats.correct}/{quizStats.answered}
                    {quizStats.answered > 0 ? ` (${quizAccuracy}%)` : ''}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums py-1">
                  <span>Appunti salvati</span>
                  <strong className="text-slate-900 dark:text-white">{notesCount}</strong>
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setIsQuizOpen(true)}
                    className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-800 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    <span>Avvia Sfida Quiz per la classe</span>
                  </button>

                  {notesCount > 0 && (
                    <button
                      type="button"
                      onClick={handleExportNotes}
                      className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-500" />
                      <span>Esporta appunti (.txt)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Visual Legend */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2.5 text-xs">
                  <h3 className="font-semibold text-slate-700 dark:text-slate-300">Legenda</h3>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredHolidays.length} visibili
                  </span>
                </div>
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0 tabular-nums">
                      12
                    </span>
                    <span>Festività singola</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{
                        background:
                          'conic-gradient(#e11d48 0% 33%, #059669 33% 66%, #2563eb 66% 100%)',
                      }}
                      className="w-5 h-5 rounded-full text-white font-bold flex items-center justify-center text-[10px] shrink-0 tabular-nums"
                    >
                      3
                    </span>
                    <span>Festività sovrapposte</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center text-[10px] shrink-0 font-medium tabular-nums">
                      24
                    </span>
                    <span>Spunto quotidiano</span>
                  </div>
                </div>
              </div>

              {/* Info Note */}
              <div className="mt-5 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-800 flex gap-2.5 text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                <p>
                  Strumento di educazione interculturale per IRC, storia e cittadinanza attiva.
                </p>
              </div>
            </div>
          </aside>

          {/* Main Content - Calendar View */}
          <div id="calendario" className="flex-1 min-w-0">
            {selectedReligions.size === 0 && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-4 text-amber-900 dark:text-amber-200 text-sm">
                <span>
                  Nessuna tradizione selezionata: tutte le date mostrano lo spunto quotidiano.
                </span>
                <button
                  type="button"
                  onClick={selectAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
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
