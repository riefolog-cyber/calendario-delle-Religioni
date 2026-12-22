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
  isToday,
} from 'date-fns';
import { it } from 'date-fns/locale';
import { Holiday, RELIGION_COLORS, RELIGION_HEX_COLORS, RELIGION_EMOJIS } from '../data/holidays';
import { useProgress } from '../context/ProgressContext';
import { cn } from '../lib/utils';
import { CalendarDays, LayoutGrid, List, Check, Layers } from 'lucide-react';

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

  // Index holidays by date string for O(1) day lookups
  const holidaysByDate = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    holidays.forEach((h) => {
      if (!onlyOverlaps) {
        const existing = map.get(h.date) || [];
        existing.push(h);
        map.set(h.date, existing);
      }
    });

    if (onlyOverlaps) {
      const rawMap = new Map<string, Holiday[]>();
      holidays.forEach((h) => {
        const existing = rawMap.get(h.date) || [];
        existing.push(h);
        rawMap.set(h.date, existing);
      });
      rawMap.forEach((list, dateStr) => {
        if (list.length > 1) {
          map.set(dateStr, list);
        }
      });
    }
    return map;
  }, [holidays, onlyOverlaps]);

  const effectiveHolidays = useMemo(() => {
    if (!onlyOverlaps) return holidays;
    return holidays.filter((h) => (holidaysByDate.get(h.date)?.length || 0) > 1);
  }, [holidays, onlyOverlaps, holidaysByDate]);

  // Chronological list grouped by month for 'list' view
  const chronologicalMonths = useMemo(() => {
    const mapped = filteredMonths.map((month) => {
      const monthIdx = month.getMonth();
      const items = effectiveHolidays
        .filter((h) => {
          const d = parseISO(h.date);
          return d.getMonth() === monthIdx && d.getFullYear() === year;
        })
        .sort((a, b) => a.date.localeCompare(b.date));
      return { month, items };
    });

    // When showing multiple months, omit empty months to keep the list scannable
    if (activeMonthFilter === null) {
      return mapped.filter((group) => group.items.length > 0);
    }
    return mapped;
  }, [filteredMonths, effectiveHolidays, year, activeMonthFilter]);

  return (
    <div className="space-y-6">
      {/* Toolbar: Period filters, Overlaps toggle, Month select & Grid/List toggle */}
      <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 mr-1">
            <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Periodo</span>
          </div>

          {/* Segmented Period Filter */}
          <div
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl gap-1"
            role="group"
            aria-label="Filtra periodo scolastico"
          >
            <button
              type="button"
              onClick={() => {
                setPeriod('all');
                setActiveMonthFilter(null);
              }}
              aria-pressed={period === 'all' && activeMonthFilter === null}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                period === 'all' && activeMonthFilter === null
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              Anno intero
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriod('q1');
                setActiveMonthFilter(null);
              }}
              aria-pressed={period === 'q1' && activeMonthFilter === null}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                period === 'q1' && activeMonthFilter === null
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              1° Quadrimestre
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriod('q2');
                setActiveMonthFilter(null);
              }}
              aria-pressed={period === 'q2' && activeMonthFilter === null}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                period === 'q2' && activeMonthFilter === null
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              2° Quadrimestre
            </button>
          </div>
        </div>

        {/* Overlaps toggle + Month dropdown + View mode toggle */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => setOnlyOverlaps((prev) => !prev)}
            aria-pressed={onlyOverlaps}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
              onlyOverlaps
                ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-semibold'
                : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
            title="Mostra solo i giorni in cui coincidono più tradizioni religiose"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Solo coincidenze</span>
          </button>

          <select
            value={activeMonthFilter === null ? '' : activeMonthFilter}
            onChange={(e) => {
              if (e.target.value === '') {
                setActiveMonthFilter(null);
              } else {
                setActiveMonthFilter(Number(e.target.value));
              }
            }}
            className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium px-3 py-2 rounded-xl border border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            aria-label="Filtra per mese specifico"
          >
            <option value="">Tutti i mesi</option>
            {allMonths.map((m, idx) => (
              <option key={idx} value={idx}>
                {format(m, 'MMMM', { locale: it })}
              </option>
            ))}
          </select>

          <div
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl gap-0.5"
            role="group"
            aria-label="Modalità di visualizzazione"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
              title="Vista cronologica festività"
              aria-label="Vista cronologica festività"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'grid' ? (
        /* Grid of Months */
        <div
          className={cn(
            'grid gap-6',
            activeMonthFilter !== null
              ? 'grid-cols-1 max-w-lg mx-auto'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          )}
        >
          {filteredMonths.map((month) => {
            const monthStart = startOfMonth(month);
            const monthEnd = endOfMonth(month);
            const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

            const startDayIndex = (getDay(monthStart) + 6) % 7;
            const emptyDays = Array.from({ length: startDayIndex }, (_, i) => i);

            const monthHolidays = effectiveHolidays.filter((h) => {
              const hDate = parseISO(h.date);
              return hDate.getMonth() === month.getMonth() && hDate.getFullYear() === year;
            });

            return (
              <div
                key={month.toISOString()}
                className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-colors"
              >
                <div>
                  {/* Month Title Header — clean unboxed metadata */}
                  <div className="flex items-baseline justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 capitalize tracking-tight">
                      {format(month, 'MMMM', { locale: it })}
                    </h3>

                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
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
                          'text-center text-xs font-semibold py-1',
                          day.isWeekend
                            ? 'text-slate-400 dark:text-slate-600'
                            : 'text-slate-500 dark:text-slate-400'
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
                      const primaryHoliday = hasHoliday ? dayHolidays[0] : null;
                      const isTodayDate = isToday(day);
                      const isVisited = exploredDates.has(dateIsoStr);
                      const hasNote = getNote(dateIsoStr).trim().length > 0;

                      let bgColorClass =
                        'text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300';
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
                          'font-bold ring-2 ring-white dark:ring-slate-900 shadow-sm hover:scale-110 z-10';
                      } else if (primaryHoliday) {
                        bgColorClass = `${RELIGION_COLORS[primaryHoliday.religion]} font-semibold shadow-xs hover:scale-110`;
                      }

                      const baseTitle = hasHoliday
                        ? dayHolidays
                            .map((h) => `${h.name} (${h.religion} ${RELIGION_EMOJIS[h.religion]})`)
                            .join(' + ')
                        : `Riflessione e quiz del ${format(day, 'd MMMM', { locale: it })}`;

                      const statusHints = [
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
                            'h-9 w-9 mx-auto rounded-full flex items-center justify-center text-xs sm:text-sm tabular-nums transition-transform duration-150 relative cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                            isTodayDate
                              ? 'ring-2 ring-indigo-600 dark:ring-indigo-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 font-bold'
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
                            <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-bold flex items-center justify-center border border-white dark:border-slate-900 pointer-events-none tabular-nums">
                              {dayHolidays.length}
                            </span>
                          )}

                          {/* Saved lesson note dot indicator */}
                          {hasNote && (
                            <span
                              className="absolute -bottom-0.5 left-0.5 w-2 h-2 rounded-full bg-amber-400 border border-white dark:border-slate-900 pointer-events-none"
                              aria-hidden="true"
                            />
                          )}

                          {/* Visited dot indicator */}
                          {isVisited && (
                            <span
                              className={cn(
                                'absolute -bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-white dark:border-slate-900 pointer-events-none',
                                hasHoliday ? 'bg-emerald-400' : 'bg-indigo-500 dark:bg-indigo-400'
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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {chronologicalMonths.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Nessuna ricorrenza corrisponde ai filtri attivi in questo periodo.
              </p>
              {onlyOverlaps && (
                <button
                  type="button"
                  onClick={() => setOnlyOverlaps(false)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Mostra tutte le festività
                </button>
              )}
            </div>
          ) : (
            chronologicalMonths.map(({ month, items }) => (
              <div key={month.toISOString()} className="p-5">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 capitalize">
                    {format(month, 'MMMM yyyy', { locale: it })}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {items.length} {items.length === 1 ? 'ricorrenza' : 'ricorrenze'}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                    Nessuna festività filtrata in questo mese — ogni giorno offre uno spunto interreligioso nella vista griglia.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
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
                          className="w-full py-3 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span className="w-16 shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                              {format(d, 'dd MMM', { locale: it })}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                                {holiday.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <span>{RELIGION_EMOJIS[holiday.religion]}</span>
                                <span>{holiday.religion}</span>
                                {sameDayHolidays.length > 1 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                      Coincide con {sameDayHolidays.length - 1}{' '}
                                      {sameDayHolidays.length - 1 === 1 ? 'altra festa' : 'altre feste'}
                                    </span>
                                  </>
                                )}
                                {hasNote && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                                      Appunti
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-xs text-slate-400 dark:text-slate-500">
                            {isVisited && (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                <Check className="w-3.5 h-3.5" />
                                Esplorato
                              </span>
                            )}
                            <span className="text-indigo-600 dark:text-indigo-400 font-medium group-hover:translate-x-0.5 transition-transform">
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
