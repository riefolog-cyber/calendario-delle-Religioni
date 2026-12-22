import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { X, CalendarClock, CalendarPlus, Check, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  HOLIDAYS_2026,
  Holiday,
  RELIGION_EMOJIS,
  RELIGION_HEX_COLORS,
  getUpcomingHolidays,
} from '../data/holidays';
import { useProgress } from '../context/ProgressContext';
import { downloadHolidaysIcs } from '../lib/icsExport';
import { cn } from '../lib/utils';

interface UpcomingHolidaysModalProps {
  filteredHolidays: Holiday[];
  hasActiveFilter: boolean;
  onClose: () => void;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}

export function UpcomingHolidaysModal({
  filteredHolidays,
  hasActiveFilter,
  onClose,
  onSelectHoliday,
}: UpcomingHolidaysModalProps) {
  const [scope, setScope] = useState<'filtered' | 'all'>(
    filteredHolidays.length > 0 ? 'filtered' : 'all'
  );
  const { exploredDates, getNote } = useProgress();

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const sourceHolidays = scope === 'filtered' && filteredHolidays.length > 0 ? filteredHolidays : HOLIDAYS_2026;

  const upcomingList = useMemo(() => {
    const now = new Date();
    const refDate = new Date(2026, now.getMonth(), now.getDate());
    return getUpcomingHolidays(refDate, sourceHolidays, 12);
  }, [sourceHolidays]);

  const holidaysByDate = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    HOLIDAYS_2026.forEach((h) => {
      const existing = map.get(h.date);
      if (existing) existing.push(h);
      else map.set(h.date, [h]);
    });
    return map;
  }, []);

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
        className="absolute inset-0 bg-stone-950/65 dark:bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl bg-white dark:bg-[#1A1815] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-stone-200/90 dark:border-stone-800"
      >
        {/* Header */}
        <div className="shrink-0 p-6 sm:p-7 bg-stone-900 dark:bg-[#141210] text-white flex items-start justify-between gap-4 border-b border-stone-800">
          <div>
            <div className="text-xs font-medium tracking-wide text-amber-300 mb-1.5 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span>Pianificazione didattica</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-stone-300">
                Prossime {upcomingList.length} ricorrenze
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Prossime festività
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer shrink-0"
            title="Chiudi (Esc)"
            aria-label="Chiudi agenda prossime festività"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="shrink-0 px-6 py-3 bg-stone-100/90 dark:bg-[#141210] border-b border-stone-200/90 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          {hasActiveFilter && filteredHolidays.length > 0 ? (
            <div
              className="inline-flex items-center p-0.5 bg-stone-200/70 dark:bg-stone-900 rounded-lg gap-0.5"
              role="group"
              aria-label="Ambito ricorrenze"
            >
              <button
                type="button"
                onClick={() => setScope('filtered')}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  scope === 'filtered'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs font-semibold'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                )}
              >
                Tradizioni filtrate
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  scope === 'all'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-xs font-semibold'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                )}
              >
                Tutte le 8 tradizioni
              </button>
            </div>
          ) : (
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Tutte le 8 tradizioni in ordine cronologico
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              downloadHolidaysIcs(
                upcomingList.map((item) => item.holiday),
                2026
              )
            }
            disabled={upcomingList.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-[#1D3B8B] dark:hover:border-blue-400 hover:text-[#1D3B8B] dark:hover:text-blue-300 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Esporta .ics</span>
          </button>
        </div>

        {/* Chronological Agenda Body */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 bg-[#F9F7F2] dark:bg-[#11100E]">
          <div className="bg-white dark:bg-[#1A1815] rounded-2xl border border-stone-200/90 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800/80">
            {upcomingList.map(({ holiday, dateObj, daysAway, isNextCycle }) => {
              const sameDayHolidays = holidaysByDate.get(holiday.date) || [holiday];
              const isVisited = exploredDates.has(holiday.date);
              const hasNote = getNote(holiday.date).trim().length > 0;

              return (
                <button
                  key={`${holiday.id}-${isNextCycle ? 'next' : 'curr'}`}
                  type="button"
                  onClick={() => onSelectHoliday(dateObj, sameDayHolidays)}
                  className="w-full p-4 sm:px-5 hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 shrink-0 pt-0.5">
                      <div className="text-xs font-bold text-stone-900 dark:text-stone-100 capitalize tabular-nums">
                        {format(dateObj, 'd MMM', { locale: it })}
                      </div>
                      <div className="text-[11px] font-semibold text-[#1D3B8B] dark:text-blue-400 tabular-nums mt-0.5">
                        {daysAway === 0
                          ? 'Oggi'
                          : daysAway === 1
                            ? 'Domani'
                            : `Tra ${daysAway} gg`}
                      </div>
                    </div>

                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                      style={{ backgroundColor: RELIGION_HEX_COLORS[holiday.religion] }}
                      aria-hidden="true"
                    />

                    <div className="min-w-0">
                      <div className="font-display font-semibold text-base text-stone-900 dark:text-stone-100 group-hover:text-[#1D3B8B] dark:group-hover:text-blue-400 transition-colors truncate">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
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
                            <span className="text-[#1D3B8B] dark:text-blue-400 font-medium">
                              Coincide con {sameDayHolidays.length - 1}{' '}
                              {sameDayHolidays.length - 1 === 1 ? 'altra festa' : 'altre feste'}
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

                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    {isVisited && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Esplorato
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1D3B8B] dark:text-blue-400 whitespace-nowrap">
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
