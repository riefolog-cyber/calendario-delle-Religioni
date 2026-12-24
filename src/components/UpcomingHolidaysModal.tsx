import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { X, CalendarClock, CalendarPlus, Check, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  Holiday,
  RELIGION_EMOJIS,
  RELIGION_HEX_COLORS,
  MIN_CALENDAR_YEAR,
  getHolidaysForYear,
  getUpcomingHolidays,
  getHolidaysForDateKey,
} from '../data/holidays';
import { useProgress } from '../context/ProgressContext';
import { downloadHolidaysIcs } from '../lib/icsExport';
import { useModalBehavior } from '../lib/useModalBehavior';
import { cn } from '../lib/utils';

interface UpcomingHolidaysModalProps {
  year?: number;
  filteredHolidays: Holiday[];
  hasActiveFilter: boolean;
  onClose: () => void;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}

export function UpcomingHolidaysModal({
  year = MIN_CALENDAR_YEAR,
  filteredHolidays,
  hasActiveFilter,
  onClose,
  onSelectHoliday,
}: UpcomingHolidaysModalProps) {
  const [scope, setScope] = useState<'filtered' | 'all'>(
    filteredHolidays.length > 0 ? 'filtered' : 'all'
  );
  const { exploredDates, notedDateKeys } = useProgress();
  const dialogRef = useModalBehavior(onClose);

  const allYearHolidays = useMemo(() => getHolidaysForYear(year), [year]);
  const sourceHolidays =
    scope === 'filtered' && filteredHolidays.length > 0 ? filteredHolidays : allYearHolidays;

  const isCurrentRealYear = new Date().getFullYear() === year;

  const upcomingList = useMemo(() => {
    const now = new Date();
    const refDate =
      now.getFullYear() === year
        ? new Date(year, now.getMonth(), now.getDate())
        : new Date(year, 0, 1);
    return getUpcomingHolidays(refDate, sourceHolidays, 12);
  }, [sourceHolidays, year]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Agenda delle prossime festività"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 bg-[var(--overlay-bg)] backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-hairline focus:outline-none"
      >
        {/* Header */}
        <div className="shrink-0 p-6 sm:p-7 bg-modal-header text-white flex items-start justify-between gap-4 border-b border-white/10">
          <div>
            <div className="text-xs font-medium tracking-wide text-amber-300 mb-1.5 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span>Pianificazione didattica {year}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-white/75">
                {isCurrentRealYear
                  ? `Prossime ${upcomingList.length} ricorrenze`
                  : `Prime ${upcomingList.length} ricorrenze dell’anno`}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {isCurrentRealYear ? `Prossime festività ${year}` : `Agenda festività ${year}`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Chiudi (Esc)"
            aria-label="Chiudi agenda prossime festività"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="shrink-0 px-6 py-3 bg-surface-subtle border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          {hasActiveFilter && filteredHolidays.length > 0 ? (
            <div
              className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg gap-0.5 border border-hairline"
              role="group"
              aria-label="Ambito ricorrenze"
            >
              <button
                type="button"
                onClick={() => setScope('filtered')}
                aria-pressed={scope === 'filtered'}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  scope === 'filtered'
                    ? 'bg-surface text-ink shadow-xs font-semibold'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                Tradizioni filtrate
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                aria-pressed={scope === 'all'}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  scope === 'all'
                    ? 'bg-surface text-ink shadow-xs font-semibold'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                Tutte le 8 tradizioni
              </button>
            </div>
          ) : (
            <span className="text-xs text-ink-muted">
              Tutte le 8 tradizioni in ordine cronologico
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              downloadHolidaysIcs(
                upcomingList.map((item) => item.holiday),
                year,
                'prossime'
              )
            }
            disabled={upcomingList.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink-secondary hover:border-accent hover:text-accent transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span className="tabular-nums">Esporta .ics ({upcomingList.length})</span>
          </button>
        </div>

        {/* Chronological Agenda Body */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 bg-canvas">
          <div className="bg-surface rounded-xl border border-hairline divide-y divide-hairline overflow-hidden">
            {upcomingList.map(({ holiday, dateObj, daysAway, isNextCycle }) => {
              const sameDayHolidays = getHolidaysForDateKey(holiday.date);
              const isVisited = exploredDates.has(holiday.date);
              const hasNote = notedDateKeys.has(holiday.date);

              return (
                <button
                  key={`${holiday.id}-${isNextCycle ? 'next' : 'curr'}`}
                  type="button"
                  onClick={() => onSelectHoliday(dateObj, sameDayHolidays)}
                  className="w-full p-4 sm:px-5 hover:bg-surface-hover transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 shrink-0 pt-0.5">
                      <div className="text-xs font-bold text-ink capitalize tabular-nums">
                        {format(dateObj, 'd MMM', { locale: it })}
                      </div>
                      <div className="text-[11px] font-semibold text-accent tabular-nums mt-0.5">
                        {isCurrentRealYear
                          ? daysAway === 0
                            ? 'Oggi'
                            : daysAway === 1
                              ? 'Domani'
                              : `Tra ${daysAway} gg`
                          : format(dateObj, 'EEEE', { locale: it })}
                      </div>
                    </div>

                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                      style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                      aria-hidden="true"
                    />

                    <div className="min-w-0">
                      <div className="font-display font-semibold text-base text-ink group-hover:text-accent transition-colors truncate">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>
                          {RELIGION_EMOJIS[holiday.religion]} {holiday.religion}
                        </span>
                        {isNextCycle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Prossimo ciclo</span>
                          </>
                        )}
                        {sameDayHolidays.length > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-accent font-medium">
                              Coincide con {sameDayHolidays.length - 1}{' '}
                              {sameDayHolidays.length - 1 === 1 ? 'altra festa' : 'altre feste'}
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

                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    {isVisited && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Esplorato
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-accent whitespace-nowrap">
                      <span>Apri</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
