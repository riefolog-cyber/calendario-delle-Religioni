import React, { useState, useMemo } from 'react';
import {
  format,
  startOfYear,
  addMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  parseISO,
  getDay,
} from 'date-fns';
import { it } from 'date-fns/locale';
import { Holiday, RELIGION_COLORS, RELIGION_HEX_COLORS, RELIGION_EMOJIS } from '../data/holidays';
import { useProgress } from '../context/ProgressContext';
import { downloadHolidaysIcs } from '../lib/icsExport';
import { cn } from '../lib/utils';
import { CalendarDays, LayoutGrid, List, Check, Layers, CalendarPlus } from 'lucide-react';

interface CalendarProps {
  year: number;
  holidays: Holiday[];
  onDayClick: (date: Date, holidays: Holiday[]) => void;
}

const WEEKDAYS = [
  { label: 'L', name: 'Lunedì' },
  { label: 'M', name: 'Martedì' },
  { label: 'M', name: 'Mercoledì' },
  { label: 'G', name: 'Giovedì' },
  { label: 'V', name: 'Venerdì' },
  { label: 'S', name: 'Sabato', isWeekend: true },
  { label: 'D', name: 'Domenica', isWeekend: true },
];

type PeriodFilter = 'all' | 'q1' | 'q2';
type ViewMode = 'grid' | 'list';

export function Calendar({ year, holidays, onDayClick }: CalendarProps) {
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [activeMonthFilter, setActiveMonthFilter] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [onlyOverlaps, setOnlyOverlaps] = useState(false);
  const { exploredDates, getNote } = useProgress();

  // Reference today's month/day inside the displayed year for consistent ring highlight
  const todayIsoInYear = useMemo(() => {
    const now = new Date();
    return format(new Date(year, now.getMonth(), now.getDate()), 'yyyy-MM-dd');
  }, [year]);

  // Memoize all 12 months for the given year
  const allMonths = useMemo(() => {
    const startDate = startOfYear(new Date(year, 0, 1));
    return Array.from({ length: 12 }, (_, i) => addMonths(startDate, i));
  }, [year]);

  // Filter months based on user selection
  const filteredMonths = useMemo(() => {
    return allMonths.filter((month) => {
      const monthIndex = month.getMonth();
      if (activeMonthFilter !== null) {
        return monthIndex === activeMonthFilter;
      }
      if (period === 'q1') {
        return [8, 9, 10, 11, 0].includes(monthIndex);
      }
      if (period === 'q2') {
        return [1, 2, 3, 4, 5].includes(monthIndex);
      }
      return true;
    });
  }, [allMonths, activeMonthFilter, period]);

  // Single-pass index of holidays by ISO date string
  const holidaysByDate = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    holidays.forEach((h) => {
      const existing = map.get(h.date);
      if (existing) {
        existing.push(h);
      } else {
        map.set(h.date, [h]);
      }
    });
    return map;
  }, [holidays]);

  // Count distinct days with overlapping traditions
  const overlapDaysCount = useMemo(() => {
    let count = 0;
    holidaysByDate.forEach((list) => {
      if (list.length > 1) count += 1;
    });
    return count;
  }, [holidaysByDate]);

  const effectiveHolidays = useMemo(() => {
    if (!onlyOverlaps) return holidays;
    return holidays.filter((h) => (holidaysByDate.get(h.date)?.length || 0) > 1);
  }, [holidays, onlyOverlaps, holidaysByDate]);

  // Pre-indexed holidays by month index (0..11) to avoid repeated parseISO inside render loops
  const holidaysByMonth = useMemo(() => {
    const map = new Map<number, Holiday[]>();
    effectiveHolidays.forEach((h) => {
      const d = parseISO(h.date);
      if (d.getFullYear() !== year) return;
      const monthIdx = d.getMonth();
      const existing = map.get(monthIdx);
      if (existing) {
        existing.push(h);
      } else {
        map.set(monthIdx, [h]);
      }
    });
    map.forEach((items) => items.sort((a, b) => a.date.localeCompare(b.date)));
    return map;
  }, [effectiveHolidays, year]);

  // Chronological list grouped by month for 'list' view
  const chronologicalMonths = useMemo(() => {
    const mapped = filteredMonths.map((month) => ({
      month,
      items: holidaysByMonth.get(month.getMonth()) || [],
    }));

    if (activeMonthFilter === null) {
      return mapped.filter((group) => group.items.length > 0);
    }
    return mapped;
  }, [filteredMonths, holidaysByMonth, activeMonthFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar: Period filters, Overlaps toggle, Export .ics, View mode & Quick Month Strip */}
      <div className="bg-white dark:bg-[#1A1815] p-4 rounded-2xl border border-stone-200/90 dark:border-stone-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-300">
              <CalendarDays className="w-4 h-4 text-[#1D3B8B] dark:text-blue-400" />
              <span>Periodo</span>
            </div>

            {/* Segmented Period Filter */}
            <div
              className="inline-flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-xl gap-1 border border-stone-200/70 dark:border-stone-800"
              role="group"
              aria-label="Filtra periodo scolastico"
            >
              {(
                [
                  { id: 'all', label: 'Anno intero' },
                  { id: 'q1', label: '1° Quadrimestre' },
                  { id: 'q2', label: '2° Quadrimestre' },
                ] as const
              ).map((tab) => {
                const active = period === tab.id && activeMonthFilter === null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPeriod(tab.id);
                      setActiveMonthFilter(null);
                    }}
                    aria-pressed={active}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                      active
                        ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs font-semibold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overlaps spotlight + iCalendar export + View mode toggle */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setOnlyOverlaps((prev) => !prev)}
              aria-pressed={onlyOverlaps}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                onlyOverlaps
                  ? 'bg-[#1D3B8B]/10 dark:bg-blue-500/15 border-[#1D3B8B]/40 dark:border-blue-400/40 text-[#1D3B8B] dark:text-blue-300 font-semibold'
                  : 'bg-stone-100 dark:bg-stone-900 border-stone-200/70 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              )}
              title="Evidenzia i giorni in cui coincidono più tradizioni religiose"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">Coincidenze ({overlapDaysCount})</span>
            </button>

            <button
              type="button"
              onClick={() => downloadHolidaysIcs(effectiveHolidays, year)}
              disabled={effectiveHolidays.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border bg-stone-100 dark:bg-stone-900 border-stone-200/70 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:text-[#1D3B8B] dark:hover:text-blue-300 hover:border-[#1D3B8B]/40 dark:hover:border-blue-400/40 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400"
              title="Esporta le festività filtrate in formato calendario (.ics) per Google Calendar, Apple Calendar o Outlook"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Esporta .ics</span>
            </button>

            <div
              className="inline-flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-xl gap-0.5 border border-stone-200/70 dark:border-stone-800"
              role="group"
              aria-label="Modalità di visualizzazione"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-stone-800 text-[#1D3B8B] dark:text-blue-400 shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                )}
                title="Vista calendario a griglia"
                aria-label="Vista calendario a griglia"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                  viewMode === 'list'
                    ? 'bg-white dark:bg-stone-800 text-[#1D3B8B] dark:text-blue-400 shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                )}
                title="Vista cronologica festività"
                aria-label="Vista cronologica festività"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick 1-click Month Strip */}
        <div
          className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center gap-1 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Salta a un mese specifico"
        >
          <button
            type="button"
            onClick={() => setActiveMonthFilter(null)}
            aria-pressed={activeMonthFilter === null}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
              activeMonthFilter === null
                ? 'bg-[#1D3B8B] dark:bg-blue-600 text-white font-semibold'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
            )}
          >
            Tutti
          </button>
          {allMonths.map((m, idx) => {
            const isSelected = activeMonthFilter === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveMonthFilter(isSelected ? null : idx)}
                aria-pressed={isSelected}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                  isSelected
                    ? 'bg-[#1D3B8B] dark:bg-blue-600 text-white font-semibold'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                )}
              >
                {format(m, 'MMM', { locale: it })}
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === 'grid' ? (
        /* Grid of Months */
        <div
          className={cn(
            'grid gap-5',
            activeMonthFilter !== null
              ? 'grid-cols-1 max-w-lg mx-auto'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          )}
        >
          {filteredMonths.map((month) => {
            const monthStart = startOfMonth(month);
            const monthEnd = endOfMonth(month);
            const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

            const startDayIndex = (getDay(monthStart) + 6) % 7;
            const emptyDays = Array.from({ length: startDayIndex }, (_, i) => i);
            const monthHolidays = holidaysByMonth.get(month.getMonth()) || [];

            return (
              <div
                key={month.toISOString()}
                className="bg-white dark:bg-[#1A1815] rounded-2xl p-5 border border-stone-200/90 dark:border-stone-800 flex flex-col justify-between transition-colors"
              >
                <div>
                  {/* Month Title Header — editorial typography, unboxed metadata */}
                  <div className="flex items-baseline justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800/80">
                    <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100 capitalize tracking-tight">
                      {format(month, 'MMMM', { locale: it })}
                    </h3>

                    <span className="text-xs font-medium text-stone-500 dark:text-stone-400 tabular-nums">
                      {monthHolidays.length > 0
                        ? `${monthHolidays.length} festività`
                        : onlyOverlaps
                          ? 'Nessuna coincidenza'
                          : 'Spunti quotidiani'}
                    </span>
                  </div>

                  {/* Weekdays Header */}
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {WEEKDAYS.map((day, i) => (
                      <div
                        key={i}
                        className={cn(
                          'text-center text-[11px] font-semibold py-1',
                          day.isWeekend
                            ? 'text-stone-400 dark:text-stone-600'
                            : 'text-stone-500 dark:text-stone-400'
                        )}
                        title={day.name}
                      >
                        {day.label}
                      </div>
                    ))}
                  </div>

                  {/* Days Grid */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {emptyDays.map((_, i) => (
                      <div key={`empty-${i}`} className="h-9 w-full" aria-hidden="true" />
                    ))}

                    {days.map((day) => {
                      const dateIsoStr = format(day, 'yyyy-MM-dd');
                      const dayHolidays = holidaysByDate.get(dateIsoStr) || [];
                      const hasHoliday = dayHolidays.length > 0;
                      const isMultiple = dayHolidays.length > 1;
                      const isDimmedByOverlapFilter = onlyOverlaps && hasHoliday && !isMultiple;
                      const primaryHoliday = hasHoliday ? dayHolidays[0] : null;
                      const isTodayDate = dateIsoStr === todayIsoInYear;
                      const isVisited = exploredDates.has(dateIsoStr);
                      const hasNote = getNote(dateIsoStr).trim().length > 0;

                      let bgColorClass =
                        'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-950 dark:hover:text-white';
                      let inlineStyle: React.CSSProperties = {};

                      if (isMultiple) {
                        const colors = dayHolidays.map((h) => RELIGION_HEX_COLORS[h.religion]);
                        const step = 100 / colors.length;
                        const gradientStops = colors
                          .map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`)
                          .join(', ');
                        inlineStyle = {
                          background: `conic-gradient(${gradientStops})`,
                          color: 'white',
                          textShadow: '0px 1px 2px rgba(0,0,0,0.85)',
                        };
                        bgColorClass =
                          'font-bold ring-2 ring-white dark:ring-[#1A1815] shadow-sm hover:scale-110 z-10';
                      } else if (primaryHoliday) {
                        bgColorClass = cn(
                          RELIGION_COLORS[primaryHoliday.religion],
                          'font-semibold shadow-xs hover:scale-110',
                          isDimmedByOverlapFilter && 'opacity-25 hover:opacity-80'
                        );
                      }

                      const baseTitle = hasHoliday
                        ? dayHolidays
                            .map((h) => `${h.name} (${h.religion} ${RELIGION_EMOJIS[h.religion]})`)
                            .join(' + ')
                        : `Riflessione e quiz del ${format(day, 'd MMMM', { locale: it })}`;

                      const statusHints = [
                        isTodayDate ? 'Oggi' : null,
                        isVisited ? 'Già esplorato' : null,
                        hasNote ? 'Appunti salvati' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      const fullTitle = statusHints ? `${baseTitle} · ${statusHints}` : baseTitle;

                      return (
                        <button
                          key={day.toISOString()}
                          type="button"
                          onClick={() => onDayClick(day, dayHolidays)}
                          style={inlineStyle}
                          className={cn(
                            'h-9 w-9 mx-auto rounded-full flex items-center justify-center text-xs sm:text-sm tabular-nums transition-transform duration-150 relative cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                            isTodayDate
                              ? 'ring-2 ring-[#1D3B8B] dark:ring-blue-400 ring-offset-2 ring-offset-white dark:ring-offset-[#1A1815] font-bold'
                              : '',
                            !hasHoliday ? 'hover:scale-105' : '',
                            bgColorClass
                          )}
                          title={fullTitle}
                          aria-label={fullTitle}
                        >
                          {format(day, 'd')}

                          {/* Multiple holidays badge count */}
                          {isMultiple && (
                            <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-[10px] font-bold flex items-center justify-center border border-white dark:border-[#1A1815] pointer-events-none tabular-nums">
                              {dayHolidays.length}
                            </span>
                          )}

                          {/* Saved lesson note dot indicator */}
                          {hasNote && (
                            <span
                              className="absolute -bottom-0.5 left-0.5 w-2 h-2 rounded-full bg-amber-500 border border-white dark:border-[#1A1815] pointer-events-none"
                              aria-hidden="true"
                            />
                          )}

                          {/* Visited dot indicator */}
                          {isVisited && (
                            <span
                              className={cn(
                                'absolute -bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-white dark:border-[#1A1815] pointer-events-none',
                                hasHoliday ? 'bg-emerald-400' : 'bg-[#1D3B8B] dark:bg-blue-400'
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Chronological List View for fast lesson planning */
        <div className="bg-white dark:bg-[#1A1815] rounded-2xl border border-stone-200/90 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800/80">
          {chronologicalMonths.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Nessuna ricorrenza corrisponde ai filtri attivi in questo periodo.
              </p>
              {onlyOverlaps && (
                <button
                  type="button"
                  onClick={() => setOnlyOverlaps(false)}
                  className="px-4 py-2 rounded-xl bg-[#1D3B8B] hover:bg-[#162F72] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Mostra tutte le festività
                </button>
              )}
            </div>
          ) : (
            chronologicalMonths.map(({ month, items }) => (
              <div key={month.toISOString()} className="p-5">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100 capitalize">
                    {format(month, 'MMMM yyyy', { locale: it })}
                  </h3>
                  <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    {items.length} {items.length === 1 ? 'ricorrenza' : 'ricorrenze'}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
                    Nessuna festività filtrata in questo mese — ogni giorno offre uno spunto
                    interreligioso nella vista griglia.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800/70">
                    {items.map((holiday) => {
                      const d = parseISO(holiday.date);
                      const sameDayHolidays = holidaysByDate.get(holiday.date) || [holiday];
                      const isVisited = exploredDates.has(holiday.date);
                      const hasNote = getNote(holiday.date).trim().length > 0;

                      return (
                        <button
                          key={holiday.id}
                          type="button"
                          onClick={() => onDayClick(d, sameDayHolidays)}
                          className="w-full py-3 px-2.5 -mx-2.5 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800/60 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span className="w-16 shrink-0 text-xs font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
                              {format(d, 'dd MMM', { locale: it })}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-stone-900 dark:text-stone-100 group-hover:text-[#1D3B8B] dark:group-hover:text-blue-400 transition-colors truncate">
                                {holiday.name}
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-1.5">
                                <span>{RELIGION_EMOJIS[holiday.religion]}</span>
                                <span>{holiday.religion}</span>
                                {sameDayHolidays.length > 1 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#1D3B8B] dark:text-blue-400 font-medium">
                                      Coincide con {sameDayHolidays.length - 1}{' '}
                                      {sameDayHolidays.length - 1 === 1
                                        ? 'altra festa'
                                        : 'altre feste'}
                                    </span>
                                  </>
                                )}
                                {hasNote && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                                      Appunti
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-xs text-stone-400 dark:text-stone-500">
                            {isVisited && (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <Check className="w-3.5 h-3.5" />
                                Esplorato
                              </span>
                            )}
                            <span className="text-[#1D3B8B] dark:text-blue-400 font-medium group-hover:translate-x-0.5 transition-transform">
                              Apri →
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
