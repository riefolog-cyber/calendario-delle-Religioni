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
import {
  SUPPORTED_YEARS,
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
} from '../data/dailyCurriculum';
import { useProgress } from '../context/ProgressContext';
import { downloadHolidaysIcs } from '../lib/icsExport';
import { cn } from '../lib/utils';
import {
  CalendarDays,
  LayoutGrid,
  List,
  Check,
  Layers,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Printer,
} from 'lucide-react';

export type PeriodFilter = 'all' | 'q1' | 'q2';

interface CalendarProps {
  year: number;
  onYearChange?: (year: number) => void;
  holidays: Holiday[];
  onDayClick: (date: Date, holidays: Holiday[]) => void;
  period?: PeriodFilter;
  onPeriodChange?: (period: PeriodFilter) => void;
  activeMonthFilter?: number | null;
  onActiveMonthFilterChange?: (month: number | null) => void;
  onlyOverlaps?: boolean;
  onOnlyOverlapsChange?: (next: boolean) => void;
  onPrintPlan?: () => void;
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

type ViewMode = 'grid' | 'list';

export const Calendar = React.memo(function Calendar({
  year,
  onYearChange,
  holidays,
  onDayClick,
  period: controlledPeriod,
  onPeriodChange,
  activeMonthFilter: controlledMonthFilter,
  onActiveMonthFilterChange,
  onlyOverlaps: controlledOnlyOverlaps,
  onOnlyOverlapsChange,
  onPrintPlan,
}: CalendarProps) {
  const [internalPeriod, setInternalPeriod] = useState<PeriodFilter>('all');
  const [internalMonthFilter, setInternalMonthFilter] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [internalOnlyOverlaps, setInternalOnlyOverlaps] = useState(false);

  const period = controlledPeriod ?? internalPeriod;
  const setPeriod = (next: PeriodFilter) => {
    setInternalPeriod(next);
    onPeriodChange?.(next);
  };

  const activeMonthFilter =
    controlledMonthFilter !== undefined ? controlledMonthFilter : internalMonthFilter;
  const setActiveMonthFilter = (next: number | null) => {
    setInternalMonthFilter(next);
    onActiveMonthFilterChange?.(next);
  };

  const onlyOverlaps = controlledOnlyOverlaps ?? internalOnlyOverlaps;
  const setOnlyOverlaps = (updater: boolean | ((prev: boolean) => boolean)) => {
    const nextValue = typeof updater === 'function' ? updater(onlyOverlaps) : updater;
    setInternalOnlyOverlaps(nextValue);
    onOnlyOverlapsChange?.(nextValue);
  };

  const { exploredDates, notedDateKeys } = useProgress();

  // Only highlight today's ring when viewing the real current calendar year
  const todayIsoInYear = useMemo(() => {
    const now = new Date();
    if (now.getFullYear() !== year) return null;
    return format(now, 'yyyy-MM-dd');
  }, [year]);

  const canGoPrevYear = year > MIN_CALENDAR_YEAR;
  const canGoNextYear = year < MAX_CALENDAR_YEAR;

  // Pre-compute all 12 months and their 365/366 day descriptors once per year
  const allMonthsData = useMemo(() => {
    const startDate = startOfYear(new Date(year, 0, 1));
    return Array.from({ length: 12 }, (_, idx) => {
      const month = addMonths(startDate, idx);
      const monthStart = startOfMonth(month);
      const monthEnd = endOfMonth(month);
      const startDayIndex = (getDay(monthStart) + 6) % 7;
      const days = eachDayOfInterval({ start: monthStart, end: monthEnd }).map((date) => ({
        date,
        isoKey: format(date, 'yyyy-MM-dd'),
        dayNum: String(date.getDate()),
        longLabel: format(date, 'd MMMM', { locale: it }),
      }));
      return {
        month,
        monthIndex: idx,
        monthNumberLabel: String(idx + 1).padStart(2, '0'),
        isoKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
        shortLabel: format(month, 'MMM', { locale: it }),
        monthName: format(month, 'MMMM', { locale: it }),
        monthYearLabel: format(month, 'MMMM yyyy', { locale: it }),
        emptySlots: startDayIndex,
        days,
      };
    });
  }, [year]);

  // Filter months based on user selection
  const filteredMonths = useMemo(() => {
    return allMonthsData.filter(({ monthIndex }) => {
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
  }, [allMonthsData, activeMonthFilter, period]);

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

  // Pre-computed overlapping days sorted chronologically for Coincidenze mode
  const overlapDaysList = useMemo(() => {
    const items: Array<{ dateKey: string; dateObj: Date; holidays: Holiday[] }> = [];
    holidaysByDate.forEach((list, dateKey) => {
      if (list.length > 1) {
        items.push({ dateKey, dateObj: parseISO(dateKey), holidays: list });
      }
    });
    items.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return items;
  }, [holidaysByDate]);

  const overlapDaysCount = overlapDaysList.length;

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
    const mapped = filteredMonths.map((monthData) => ({
      monthData,
      items: holidaysByMonth.get(monthData.monthIndex) || [],
    }));

    if (activeMonthFilter === null) {
      return mapped.filter((group) => group.items.length > 0);
    }
    return mapped;
  }, [filteredMonths, holidaysByMonth, activeMonthFilter]);

  // Exact holidays matching active period/month + overlaps + religion filters (for accurate .ics export)
  const visiblePeriodHolidays = useMemo(() => {
    const list: Holiday[] = [];
    for (const m of filteredMonths) {
      const items = holidaysByMonth.get(m.monthIndex);
      if (items) list.push(...items);
    }
    return list;
  }, [filteredMonths, holidaysByMonth]);

  const exportSuffix =
    activeMonthFilter !== null
      ? `mese-${String(activeMonthFilter + 1).padStart(2, '0')}`
      : period !== 'all'
        ? period
        : onlyOverlaps
          ? 'coincidenze'
          : undefined;

  return (
    <div className="space-y-5">
      {/* Archival Toolbar: Year selector, Period filters, Overlaps toggle, Export .ics, View mode & 12-Month Rhythm Strip */}
      <div className="bg-surface p-4 rounded-xl border border-hairline space-y-3.5 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {onYearChange && (
              <div
                className="inline-flex items-center bg-surface-subtle rounded-lg border border-hairline p-0.5"
                role="group"
                aria-label="Seleziona anno del calendario"
              >
                <button
                  type="button"
                  onClick={() => canGoPrevYear && onYearChange(year - 1)}
                  disabled={!canGoPrevYear}
                  className="p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title={canGoPrevYear ? `Anno precedente (${year - 1})` : 'Primo anno disponibile'}
                  aria-label="Anno precedente"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <select
                  value={year}
                  onChange={(e) => onYearChange(Number(e.target.value))}
                  aria-label="Anno calendario"
                  className="bg-transparent text-ink font-display font-bold text-sm px-1.5 py-1 rounded-md tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {SUPPORTED_YEARS.map((y) => (
                    <option key={y} value={y} className="bg-surface text-ink font-sans">
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => canGoNextYear && onYearChange(year + 1)}
                  disabled={!canGoNextYear}
                  className="p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-surface disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title={canGoNextYear ? `Anno successivo (${year + 1})` : 'Ultimo anno disponibile'}
                  aria-label="Anno successivo"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <CalendarDays className="w-4 h-4 text-accent" />
              <span>Periodo</span>
            </div>

            {/* Segmented Period Filter */}
            <div
              className="inline-flex items-center p-1 bg-surface-subtle rounded-lg gap-1 border border-hairline"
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
                      'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      active
                        ? 'bg-surface text-ink shadow-xs font-semibold'
                        : 'text-ink-muted hover:text-ink'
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
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                onlyOverlaps
                  ? 'bg-accent-soft border-accent-border text-accent font-semibold'
                  : 'bg-surface-subtle border-hairline text-ink-secondary hover:text-ink'
              )}
              title="Evidenzia i giorni in cui coincidono più tradizioni religiose"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">Coincidenze ({overlapDaysCount})</span>
            </button>

            <button
              type="button"
              onClick={() => downloadHolidaysIcs(visiblePeriodHolidays, year, exportSuffix)}
              disabled={visiblePeriodHolidays.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border bg-surface-subtle border-hairline text-ink-secondary hover:text-accent hover:border-accent-border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              title="Esporta le festività attualmente visibili in formato calendario (.ics) per Google Calendar, Apple Calendar o Outlook"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span className="tabular-nums">Esporta .ics ({visiblePeriodHolidays.length})</span>
            </button>

            {onPrintPlan && (
              <button
                type="button"
                onClick={onPrintPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border bg-surface-subtle border-hairline text-ink-secondary hover:text-accent hover:border-accent-border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                title="Stampa o salva in PDF il piano didattico del periodo selezionato con coincidenze e appunti del docente"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Stampa piano</span>
              </button>
            )}

            <div
              className="inline-flex items-center p-1 bg-surface-subtle rounded-lg gap-0.5 border border-hairline"
              role="group"
              aria-label="Modalità di visualizzazione"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'p-1.5 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  viewMode === 'grid'
                    ? 'bg-surface text-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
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
                  'p-1.5 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  viewMode === 'list'
                    ? 'bg-surface text-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                )}
                title="Vista cronologica festività"
                aria-label="Vista cronologica festività"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 12-Month Rhythm & Pigment Density Strip */}
        <div
          className="pt-3 border-t border-hairline flex items-stretch gap-1 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Ritmo annuale e salto rapido ai mesi"
        >
          <button
            type="button"
            onClick={() => setActiveMonthFilter(null)}
            aria-pressed={activeMonthFilter === null}
            className={cn(
              'px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              activeMonthFilter === null
                ? 'bg-accent-solid text-white font-semibold'
                : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
            )}
          >
            Tutti
          </button>
          {allMonthsData.map((m) => {
            const isSelected = activeMonthFilter === m.monthIndex;
            const monthItems = holidaysByMonth.get(m.monthIndex) || [];
            const monthCount = monthItems.length;
            const distinctColors = Array.from(
              new Set(monthItems.map((h) => RELIGION_HEX_COLORS[h.religion]))
            ).slice(0, 5);

            return (
              <button
                key={m.isoKey}
                type="button"
                onClick={() => setActiveMonthFilter(isSelected ? null : m.monthIndex)}
                aria-pressed={isSelected}
                title={`${m.monthName}: ${monthCount} ${monthCount === 1 ? 'festività' : 'festività'}`}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 flex flex-col items-center justify-between gap-1 min-w-[3.2rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  isSelected
                    ? 'bg-accent-solid text-white font-semibold'
                    : monthCount === 0 && onlyOverlaps
                      ? 'text-ink-muted/45 hover:text-ink hover:bg-surface-hover'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-hover'
                )}
              >
                <span className="inline-flex items-center gap-1">
                  <span>{m.shortLabel}</span>
                  {monthCount > 0 && (
                    <span
                      className={cn(
                        'text-[10px] tabular-nums',
                        isSelected ? 'text-white/80' : 'text-ink-muted'
                      )}
                    >
                      {monthCount}
                    </span>
                  )}
                </span>
                <span
                  className="w-full h-[2.5px] rounded-full overflow-hidden flex gap-px bg-surface-muted/60"
                  aria-hidden="true"
                >
                  {distinctColors.map((hex, idx) => (
                    <span
                      key={idx}
                      className="flex-1 h-full"
                      style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.85)' : hex }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Coincidenze Quick-Jump Index or Empty State */}
        {onlyOverlaps &&
          (overlapDaysList.length > 0 ? (
            <div className="pt-3 border-t border-hairline space-y-2">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span className="font-semibold text-accent">
                  Date con tradizioni sovrapposte nel {year}
                </span>
                <span className="tabular-nums">{overlapDaysList.length} date</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {overlapDaysList.map((item) => (
                  <button
                    key={item.dateKey}
                    type="button"
                    onClick={() => onDayClick(item.dateObj, item.holidays)}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-accent-soft border border-hairline hover:border-accent-border text-xs text-ink hover:text-accent transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="font-semibold tabular-nums capitalize text-ink-muted">
                      {format(item.dateObj, 'd MMM', { locale: it })}
                    </span>
                    <span aria-hidden="true" className="text-border-strong">
                      ·
                    </span>
                    <span className="font-medium truncate max-w-[16rem]">
                      {item.holidays.map((h) => h.name).join(' + ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
              <span>
                Nessuna coincidenza nello stesso giorno nel {year} con le tradizioni selezionate.
              </span>
              <button
                type="button"
                onClick={() => setOnlyOverlaps(false)}
                className="font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
              >
                Mostra tutte le festività
              </button>
            </div>
          ))}
      </div>

      {viewMode === 'grid' ? (
        /* Grid of Archival Month Folio Sheets */
        <div
          className={cn(
            'grid gap-5',
            activeMonthFilter !== null
              ? 'grid-cols-1 max-w-lg mx-auto'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          )}
        >
          {filteredMonths.map((monthData) => {
            const monthHolidays = holidaysByMonth.get(monthData.monthIndex) || [];
            const monthAccentColors = Array.from(
              new Set(monthHolidays.map((h) => RELIGION_HEX_COLORS[h.religion]))
            );
            const previewHolidays = monthHolidays.slice(0, 2);
            const remainingHolidays = monthHolidays.length - previewHolidays.length;

            return (
              <div
                key={monthData.isoKey}
                className="bg-surface rounded-xl border border-hairline overflow-hidden flex flex-col justify-between transition-colors"
              >
                {/* Delicate proportional pigment hairline representing the month's traditions */}
                <div className="h-[2.5px] w-full flex bg-surface-subtle" aria-hidden="true">
                  {monthAccentColors.map((hex, i) => (
                    <span key={i} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                  ))}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Month Title Header — archival numeral index + editorial typography */}
                    <div className="flex items-baseline justify-between mb-4 pb-3 border-b border-hairline">
                      <h3 className="font-display text-lg font-semibold text-ink capitalize tracking-tight flex items-baseline gap-2">
                        <span className="text-xs font-sans font-medium text-ink-muted tabular-nums">
                          {monthData.monthNumberLabel}
                        </span>
                        <span>{monthData.monthName}</span>
                      </h3>

                      <span className="text-xs font-medium text-ink-muted tabular-nums">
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
                            day.isWeekend ? 'text-ink-muted/65' : 'text-ink-muted'
                          )}
                          title={day.name}
                        >
                          {day.label}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: monthData.emptySlots }, (_, i) => (
                        <div key={`empty-${i}`} className="h-9 w-full" aria-hidden="true" />
                      ))}

                      {monthData.days.map(({ date: day, isoKey: dateIsoStr, dayNum, longLabel }) => {
                        const dayHolidays = holidaysByDate.get(dateIsoStr) || [];
                        const hasHoliday = dayHolidays.length > 0;
                        const isMultiple = dayHolidays.length > 1;
                        const isDimmedByOverlapFilter = onlyOverlaps && hasHoliday && !isMultiple;
                        const primaryHoliday = hasHoliday ? dayHolidays[0] : null;
                        const isTodayDate = todayIsoInYear !== null && dateIsoStr === todayIsoInYear;
                        const isVisited = exploredDates.has(dateIsoStr);
                        const hasNote = notedDateKeys.has(dateIsoStr);

                        let bgColorClass =
                          'text-ink-secondary hover:bg-surface-muted hover:text-ink';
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
                            'font-bold ring-2 ring-surface shadow-sm hover:scale-110 z-10';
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
                          : `Riflessione e quiz del ${longLabel}`;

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
                            key={dateIsoStr}
                            type="button"
                            onClick={() => onDayClick(day, dayHolidays)}
                            style={inlineStyle}
                            className={cn(
                              'h-9 w-9 mx-auto rounded-full flex items-center justify-center text-xs sm:text-sm tabular-nums transition-transform duration-150 relative cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                              isTodayDate
                                ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface font-bold'
                                : '',
                              !hasHoliday ? 'hover:scale-105' : '',
                              bgColorClass
                            )}
                            title={fullTitle}
                            aria-label={fullTitle}
                          >
                            {dayNum}

                            {/* Multiple holidays badge count */}
                            {isMultiple && (
                              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-ink text-canvas text-[10px] font-bold flex items-center justify-center border border-surface pointer-events-none tabular-nums">
                                {dayHolidays.length}
                              </span>
                            )}

                            {/* Saved lesson note dot indicator */}
                            {hasNote && (
                              <span
                                className="absolute -bottom-0.5 left-0.5 w-2 h-2 rounded-full bg-amber-500 border border-surface pointer-events-none"
                                aria-hidden="true"
                              />
                            )}

                            {/* Visited dot indicator */}
                            {isVisited && (
                              <span
                                className={cn(
                                  'absolute -bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-surface pointer-events-none',
                                  hasHoliday ? 'bg-emerald-400' : 'bg-accent'
                                )}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Archival Month Caption Footer (scannable highlights, 1-click open) */}
                  {previewHolidays.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-hairline space-y-1">
                      {previewHolidays.map((h) => {
                        const d = parseISO(h.date);
                        const sameDay = holidaysByDate.get(h.date) || [h];
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => onDayClick(d, sameDay)}
                            className="w-full flex items-center justify-between gap-2 text-left text-[11px] text-ink-secondary hover:text-accent transition-colors cursor-pointer group py-0.5"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: RELIGION_HEX_COLORS[h.religion] }}
                                aria-hidden="true"
                              />
                              <span className="truncate font-medium group-hover:underline underline-offset-2">
                                {h.name}
                              </span>
                            </span>
                            <span className="text-ink-muted tabular-nums shrink-0">
                              {format(d, 'dd MMM', { locale: it })}
                            </span>
                          </button>
                        );
                      })}
                      {remainingHolidays > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMonthFilter(monthData.monthIndex);
                            setViewMode('list');
                          }}
                          className="text-[11px] font-semibold text-accent hover:underline underline-offset-2 pt-0.5 cursor-pointer"
                        >
                          +{remainingHolidays}{' '}
                          {remainingHolidays === 1 ? 'altra ricorrenza' : 'altre ricorrenze'} →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Chronological List View styled as a clean archival schedule */
        <div className="bg-surface rounded-xl border border-hairline divide-y divide-hairline">
          {chronologicalMonths.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-ink-secondary">
                Nessuna ricorrenza corrisponde ai filtri attivi in questo periodo.
              </p>
              {onlyOverlaps && (
                <button
                  type="button"
                  onClick={() => setOnlyOverlaps(false)}
                  className="px-4 py-2 rounded-lg bg-accent-solid hover:bg-accent-solid-hover text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Mostra tutte le festività
                </button>
              )}
            </div>
          ) : (
            chronologicalMonths.map(({ monthData, items }) => (
              <div key={monthData.isoKey} className="p-5">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="font-display text-lg font-semibold text-ink capitalize flex items-baseline gap-2">
                    <span className="text-xs font-sans font-medium text-ink-muted tabular-nums">
                      {monthData.monthNumberLabel}
                    </span>
                    <span>{monthData.monthYearLabel}</span>
                  </h3>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {items.length} {items.length === 1 ? 'ricorrenza' : 'ricorrenze'}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-ink-muted py-2">
                    Nessuna festività filtrata in questo mese — ogni giorno offre uno spunto
                    interreligioso nella vista griglia.
                  </p>
                ) : (
                  <div className="divide-y divide-hairline">
                    {items.map((holiday) => {
                      const d = parseISO(holiday.date);
                      const sameDayHolidays = holidaysByDate.get(holiday.date) || [holiday];
                      const isVisited = exploredDates.has(holiday.date);
                      const hasNote = notedDateKeys.has(holiday.date);

                      return (
                        <button
                          key={holiday.id}
                          type="button"
                          onClick={() => onDayClick(d, sameDayHolidays)}
                          className="w-full py-3 px-2.5 -mx-2.5 rounded-lg hover:bg-surface-hover transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span className="w-16 shrink-0 text-xs font-semibold text-ink-muted tabular-nums">
                              {format(d, 'dd MMM', { locale: it })}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-ink group-hover:text-accent transition-colors truncate">
                                {holiday.name}
                              </div>
                              <div className="text-xs text-ink-muted flex flex-wrap items-center gap-1.5">
                                <span>{RELIGION_EMOJIS[holiday.religion]}</span>
                                <span>{holiday.religion}</span>
                                {sameDayHolidays.length > 1 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-accent font-medium">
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
                                    <span className="text-ochre font-medium">Appunti</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-xs text-ink-muted">
                            {isVisited && (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                <Check className="w-3.5 h-3.5" />
                                Esplorato
                              </span>
                            )}
                            <span className="text-accent font-medium group-hover:translate-x-0.5 transition-transform">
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
});
