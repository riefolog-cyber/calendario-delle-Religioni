import React, { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  Holiday,
  Religion,
  RELIGION_EMOJIS,
  getHolidayCalendarSystemNote,
} from '../data/holidays';
import { useProgress } from '../context/ProgressContext';

export type StudyPlanPeriod = 'all' | 'q1' | 'q2';

interface PrintableStudyPlanProps {
  year: number;
  period: StudyPlanPeriod;
  activeMonthFilter: number | null;
  onlyOverlaps: boolean;
  selectedReligions: Set<Religion>;
  holidays: Holiday[];
}

function getPeriodHeading(period: StudyPlanPeriod, activeMonthFilter: number | null, year: number): string {
  if (activeMonthFilter !== null) {
    const label = format(new Date(year, activeMonthFilter, 1), 'MMMM yyyy', { locale: it });
    return `Mese di ${label.charAt(0).toUpperCase() + label.slice(1)}`;
  }
  if (period === 'q1') return `1° Quadrimestre (Settembre – Gennaio, ${year})`;
  if (period === 'q2') return `2° Quadrimestre (Febbraio – Giugno, ${year})`;
  return `Piano annuale completo (${year})`;
}

export function PrintableStudyPlan({
  year,
  period,
  activeMonthFilter,
  onlyOverlaps,
  selectedReligions,
  holidays,
}: PrintableStudyPlanProps) {
  const { getAllNotesSorted } = useProgress();

  const periodHolidays = useMemo(() => {
    const byDateAll = new Map<string, Holiday[]>();
    holidays.forEach((h) => {
      const list = byDateAll.get(h.date);
      if (list) list.push(h);
      else byDateAll.set(h.date, [h]);
    });

    return holidays
      .filter((h) => {
        const d = parseISO(h.date);
        if (d.getFullYear() !== year) return false;
        const m = d.getMonth();
        if (activeMonthFilter !== null && m !== activeMonthFilter) return false;
        if (activeMonthFilter === null && period === 'q1' && ![8, 9, 10, 11, 0].includes(m)) {
          return false;
        }
        if (activeMonthFilter === null && period === 'q2' && ![1, 2, 3, 4, 5].includes(m)) {
          return false;
        }
        if (onlyOverlaps && (byDateAll.get(h.date)?.length || 0) <= 1) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [holidays, year, period, activeMonthFilter, onlyOverlaps]);

  const coincidences = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    periodHolidays.forEach((h) => {
      const list = map.get(h.date);
      if (list) list.push(h);
      else map.set(h.date, [h]);
    });
    return Array.from(map.entries())
      .filter(([, list]) => list.length > 1)
      .sort(([a], [b]) => a.localeCompare(b));
  }, [periodHolidays]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<number, Holiday[]>();
    periodHolidays.forEach((h) => {
      const m = parseISO(h.date).getMonth();
      const existing = groups.get(m);
      if (existing) existing.push(h);
      else groups.set(m, [h]);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => a - b);
  }, [periodHolidays]);

  const periodNotes = useMemo(() => {
    return getAllNotesSorted().filter(({ dateKey }) => {
      const d = parseISO(dateKey);
      if (d.getFullYear() !== year) return false;
      const m = d.getMonth();
      if (activeMonthFilter !== null) return m === activeMonthFilter;
      if (period === 'q1') return [8, 9, 10, 11, 0].includes(m);
      if (period === 'q2') return [1, 2, 3, 4, 5].includes(m);
      return true;
    });
  }, [getAllNotesSorted, year, period, activeMonthFilter]);

  const religionsList = Array.from(selectedReligions);
  const periodTitle = getPeriodHeading(period, activeMonthFilter, year);

  return (
    <section
      aria-label="Versione stampabile del piano didattico"
      className="hidden print:block print-plan-sheet bg-white text-stone-900 font-sans"
    >
      {/* Editorial Print Masthead */}
      <header className="pb-4 mb-6 border-b-2 border-stone-900">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-600">
              EduReligioni · Almanacco Interreligioso Didattico
            </p>
            <h1 className="font-display text-2xl font-bold text-stone-900 mt-1">
              {periodTitle}
            </h1>
          </div>
          <div className="text-right text-xs text-stone-600 tabular-nums">
            <div>Anno {year}</div>
            <div>Generato il {format(new Date(), 'd MMMM yyyy', { locale: it })}</div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-stone-300 flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-700">
          <span>
            <strong>Ricorrenze incluse:</strong> {periodHolidays.length}
          </span>
          <span>
            <strong>Coincidenze interreligiose:</strong> {coincidences.length}
          </span>
          <span>
            <strong>Appunti del docente:</strong> {periodNotes.length}
          </span>
          {onlyOverlaps && (
            <span>
              <strong>Filtro attivo:</strong> solo coincidenze nello stesso giorno
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] text-stone-600">
          <strong>Tradizioni selezionate ({religionsList.length}):</strong>{' '}
          {religionsList.length > 0 ? religionsList.join(', ') : 'Nessuna'}
        </p>
      </header>

      {/* Section 1: Interreligious Coincidences */}
      {coincidences.length > 0 && (
        <div className="mb-6 print-avoid-break">
          <h2 className="font-display text-base font-bold text-stone-900 pb-1.5 mb-2.5 border-b border-stone-400">
            1. Coincidenze interreligiose del periodo
          </h2>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-stone-400 text-left text-stone-600">
                <th className="py-1.5 pr-3 font-semibold w-28">Data</th>
                <th className="py-1.5 font-semibold">Ricorrenze sovrapposte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {coincidences.map(([dateKey, list]) => (
                <tr key={dateKey} className="print-avoid-break">
                  <td className="py-1.5 pr-3 font-semibold tabular-nums capitalize align-top">
                    {format(parseISO(dateKey), 'd MMM yyyy', { locale: it })}
                  </td>
                  <td className="py-1.5">
                    {list
                      .map((h) => `${h.name} (${h.religion})`)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Section 2: Chronological Schedule by Month */}
      <div className="mb-6">
        <h2 className="font-display text-base font-bold text-stone-900 pb-1.5 mb-3 border-b border-stone-400">
          {coincidences.length > 0 ? '2.' : '1.'} Calendario cronologico delle ricorrenze
        </h2>

        {groupedByMonth.length === 0 ? (
          <p className="text-xs text-stone-600">
            Nessuna ricorrenza corrisponde ai filtri selezionati per questo periodo.
          </p>
        ) : (
          <div className="space-y-4">
            {groupedByMonth.map(([monthIdx, items]) => {
              const monthTitle = format(new Date(year, monthIdx, 1), 'MMMM yyyy', { locale: it });
              return (
                <div key={monthIdx} className="print-month-block">
                  <h3 className="font-display text-sm font-bold text-stone-900 capitalize mb-1.5 print-heading-keep">
                    {monthTitle} ({items.length})
                  </h3>
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-stone-300 text-left text-[11px] text-stone-600">
                        <th className="py-1 pr-3 font-semibold w-24">Data</th>
                        <th className="py-1 pr-3 font-semibold">Ricorrenza</th>
                        <th className="py-1 pr-3 font-semibold w-32">Tradizione</th>
                        <th className="py-1 font-semibold">Sistema calendariale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {items.map((h) => {
                        const d = parseISO(h.date);
                        return (
                          <tr key={h.id} className="print-avoid-break">
                            <td className="py-1.5 pr-3 tabular-nums capitalize align-top">
                              {format(d, 'dd MMM (EEE)', { locale: it })}
                            </td>
                            <td className="py-1.5 pr-3 font-semibold text-stone-900 align-top">
                              {h.name}
                            </td>
                            <td className="py-1.5 pr-3 text-stone-700 align-top">
                              {RELIGION_EMOJIS[h.religion]} {h.religion}
                            </td>
                            <td className="py-1.5 text-[11px] text-stone-600 align-top">
                              {getHolidayCalendarSystemNote(h.name, h.religion)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 3: Teacher Notes for the Period */}
      {periodNotes.length > 0 && (
        <div className="pt-2">
          <h2 className="font-display text-base font-bold text-stone-900 pb-1.5 mb-3 border-b border-stone-400 print-heading-keep">
            {coincidences.length > 0 ? '3.' : '2.'} Appunti del docente allegati ({periodNotes.length})
          </h2>
          <div className="space-y-3">
            {periodNotes.map((note) => (
              <div
                key={note.dateKey}
                className="p-3 border border-stone-300 rounded print-avoid-break"
              >
                <div className="text-xs font-bold text-stone-900 capitalize mb-1">
                  {format(parseISO(note.dateKey), 'EEEE d MMMM yyyy', { locale: it })}
                </div>
                <p className="text-xs text-stone-800 whitespace-pre-wrap leading-relaxed">
                  {note.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
