import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Compass,
  BookOpen,
  MapPin,
  MessageSquareHeart,
  CalendarDays,
  ArrowLeftRight,
  Copy,
  Check,
  Layers,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  Holiday,
  RELIGION_COLORS,
  RELIGION_HEX_COLORS,
  RELIGION_EMOJIS,
  Religion,
  MIN_CALENDAR_YEAR,
  getHolidaysForYear,
  getHolidaysForDateKey,
  getTraditionEncounters,
} from '../data/holidays';
import { TRADITION_PROFILES, TraditionProfile } from '../data/traditionsGuide';
import { copyTextToClipboard } from '../lib/clipboard';
import { useModalBehavior } from '../lib/useModalBehavior';
import { cn } from '../lib/utils';

interface TraditionsAtlasModalProps {
  year?: number;
  initialReligion?: Religion;
  onClose: () => void;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}

export function TraditionsAtlasModal({
  year = MIN_CALENDAR_YEAR,
  initialReligion = 'Cristianesimo',
  onClose,
  onSelectHoliday,
}: TraditionsAtlasModalProps) {
  const [selectedReligion, setSelectedReligion] = useState<Religion>(initialReligion);
  const [compareReligion, setCompareReligion] = useState<Religion | null>(null);
  const [copiedComparison, setCopiedComparison] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const dialogRef = useModalBehavior(onClose);

  useEffect(() => {
    setSelectedReligion(initialReligion);
  }, [initialReligion]);

  useEffect(() => {
    if (compareReligion) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      const idx = TRADITION_PROFILES.findIndex((p) => p.religion === selectedReligion);
      if (idx < 0) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedReligion(
          TRADITION_PROFILES[(idx + 1) % TRADITION_PROFILES.length].religion
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedReligion(
          TRADITION_PROFILES[
            (idx - 1 + TRADITION_PROFILES.length) % TRADITION_PROFILES.length
          ].religion
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedReligion, compareReligion]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const profile =
    TRADITION_PROFILES.find((p) => p.religion === selectedReligion) || TRADITION_PROFILES[0];

  const compareProfile = compareReligion
    ? TRADITION_PROFILES.find((p) => p.religion === compareReligion) || null
    : null;

  const yearHolidays = useMemo(() => getHolidaysForYear(year), [year]);

  const relatedHolidays = useMemo(
    () =>
      yearHolidays
        .filter((h) => h.religion === selectedReligion)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [yearHolidays, selectedReligion]
  );

  const calendarEncounters = useMemo(
    () =>
      compareProfile ? getTraditionEncounters(profile.religion, compareProfile.religion, year, 5) : [],
    [profile.religion, compareProfile, year]
  );

  const toggleCompare = () => {
    setCopiedComparison(false);
    if (compareReligion) {
      setCompareReligion(null);
    } else {
      const next =
        TRADITION_PROFILES.find((p) => p.religion !== selectedReligion)?.religion || 'Ebraismo';
      setCompareReligion(next);
    }
  };

  const handleCopyComparison = async () => {
    if (!compareProfile) return;
    const encounterLines =
      calendarEncounters.length > 0
        ? [
            '',
            `INCONTRI E VICINANZE IN CALENDARIO ${year}:`,
            ...calendarEncounters.map(
              (enc) =>
                `- ${enc.holidayA.name} (${format(enc.dateA, 'd MMM', { locale: it })}) & ${enc.holidayB.name} (${format(enc.dateB, 'd MMM', { locale: it })})${enc.dayGap === 0 ? ' — stesso giorno' : ` — a ${enc.dayGap} ${enc.dayGap === 1 ? 'giorno' : 'giorni'} di distanza`}`
            ),
          ]
        : [];

    const summary = [
      `CONFRONTO INTERRELIGIOSO: ${profile.religion.toUpperCase()} vs ${compareProfile.religion.toUpperCase()}`,
      '==============================================================',
      '',
      `1. ${profile.religion}`,
      `- Origine: ${profile.origin}`,
      `- Testi sacri: ${profile.sacredTexts}`,
      `- Luogo di culto: ${profile.worshipPlace}`,
      `- Principi: ${profile.corePrinciples.join(' | ')}`,
      `- Ponte di dialogo: ${profile.dialogueBridge}`,
      '',
      `2. ${compareProfile.religion}`,
      `- Origine: ${compareProfile.origin}`,
      `- Testi sacri: ${compareProfile.sacredTexts}`,
      `- Luogo di culto: ${compareProfile.worshipPlace}`,
      `- Principi: ${compareProfile.corePrinciples.join(' | ')}`,
      `- Ponte di dialogo: ${compareProfile.dialogueBridge}`,
      ...encounterLines,
      '',
      `(EduReligioni ${year})`,
    ].join('\n');

    const ok = await copyTextToClipboard(summary);
    if (!ok) return;
    setCopiedComparison(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedComparison(false);
      copyTimerRef.current = null;
    }, 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Atlante comparativo delle tradizioni religiose"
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
        className={cn(
          'relative w-full bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-hairline transition-[max-width] duration-200 focus:outline-none',
          compareProfile ? 'max-w-5xl' : 'max-w-3xl'
        )}
      >
        {/* Header */}
        <div
          className={cn(
            'shrink-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors duration-200',
            compareProfile ? 'bg-modal-header text-white' : RELIGION_COLORS[selectedReligion]
          )}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide opacity-90 mb-1.5 flex items-center gap-2">
              <Compass className="w-4 h-4 shrink-0" />
              <span>Atlante comparativo per la classe</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">8 tradizioni · {year}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex flex-wrap items-center gap-2.5">
              {compareProfile ? (
                <>
                  <span>
                    {RELIGION_EMOJIS[profile.religion]} {profile.religion}
                  </span>
                  <span className="text-base font-sans font-normal opacity-65">a confronto con</span>
                  <span>
                    {RELIGION_EMOJIS[compareProfile.religion]} {compareProfile.religion}
                  </span>
                </>
              ) : (
                <>
                  <span>{RELIGION_EMOJIS[selectedReligion]}</span>
                  <span>{selectedReligion}</span>
                </>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {compareProfile && (
              <button
                type="button"
                onClick={handleCopyComparison}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-white bg-white/15 hover:bg-white/25 cursor-pointer whitespace-nowrap"
                title="Copia testo comparativo per la classe"
              >
                {copiedComparison ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Copiato</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Copia confronto</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={toggleCompare}
              aria-pressed={Boolean(compareProfile)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors text-white cursor-pointer whitespace-nowrap',
                compareProfile ? 'bg-white/25' : 'bg-white/15 hover:bg-white/25'
              )}
              title="Confronta due tradizioni affiancate"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{compareProfile ? 'Vista singola' : 'Confronta'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Chiudi (Esc)"
              aria-label="Chiudi Atlante"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tradition Selector Grid (Full 2x4 Visibility, Never Clipped) */}
        {!compareProfile ? (
          <div
            className="shrink-0 bg-surface-subtle px-5 sm:px-6 py-3 border-b border-hairline grid grid-cols-2 sm:grid-cols-4 gap-1.5"
            role="tablist"
            aria-label="Seleziona una tradizione religiosa"
          >
            {TRADITION_PROFILES.map((item) => {
              const isActive = item.religion === selectedReligion;
              return (
                <button
                  key={item.religion}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedReligion(item.religion)}
                  className={cn(
                    'px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    isActive
                      ? 'bg-surface text-ink border-border-strong shadow-xs font-semibold'
                      : 'bg-transparent border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink font-medium'
                  )}
                >
                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                    <span className="shrink-0 leading-none">{RELIGION_EMOJIS[item.religion]}</span>
                    <span className="truncate">{item.religion}</span>
                  </span>
                  <span
                    className={cn(
                      'w-2 h-2 rounded-full shrink-0 transition-opacity',
                      isActive ? 'opacity-100' : 'opacity-40'
                    )}
                    style={{ backgroundColor: RELIGION_HEX_COLORS[item.religion] }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="shrink-0 bg-surface-subtle px-5 sm:px-6 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-hairline">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span>Prima tradizione:</span>
              <select
                value={selectedReligion}
                onChange={(e) => {
                  const next = e.target.value as Religion;
                  setSelectedReligion(next);
                  if (next === compareReligion) {
                    setCompareReligion(selectedReligion);
                  }
                }}
                className="flex-1 bg-surface text-ink border border-hairline rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-accent cursor-pointer"
              >
                {TRADITION_PROFILES.map((p) => (
                  <option key={p.religion} value={p.religion}>
                    {RELIGION_EMOJIS[p.religion]} {p.religion}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <span>Seconda tradizione:</span>
              <select
                value={compareReligion || ''}
                onChange={(e) => {
                  const next = e.target.value as Religion;
                  setCompareReligion(next);
                  if (next === selectedReligion) {
                    setSelectedReligion(compareReligion || 'Cristianesimo');
                  }
                }}
                className="flex-1 bg-surface text-ink border border-hairline rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-accent cursor-pointer"
              >
                {TRADITION_PROFILES.map((p) => (
                  <option key={p.religion} value={p.religion}>
                    {RELIGION_EMOJIS[p.religion]} {p.religion}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Body */}
        <div className="p-6 sm:p-7 overflow-y-auto flex-1 min-h-0 bg-canvas text-ink space-y-6">
          {compareProfile ? (
            /* Side-by-Side Comparison View + Yearly Calendar Encounters */
            <div className="space-y-5">
              {calendarEncounters.length > 0 && (
                <section className="bg-accent-soft p-5 rounded-xl border border-accent-border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-accent font-semibold text-sm">
                      <Layers className="w-4 h-4 shrink-0" />
                      <h3>Incontri nel calendario {year}</h3>
                    </div>
                    <span className="text-xs text-ink-secondary tabular-nums">
                      {calendarEncounters.length}{' '}
                      {calendarEncounters.length === 1 ? 'vicinanza' : 'vicinanze'} entro 5 giorni
                    </span>
                  </div>

                  <div className="divide-y divide-accent-border">
                    {calendarEncounters.map((enc) => (
                      <button
                        key={`${enc.holidayA.id}-${enc.holidayB.id}`}
                        type="button"
                        onClick={() =>
                          onSelectHoliday(enc.dateA, getHolidaysForDateKey(enc.holidayA.date))
                        }
                        className="w-full py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-center justify-between gap-3 text-left text-xs hover:text-accent transition-colors cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink">
                          <span className="font-semibold">
                            {RELIGION_EMOJIS[enc.holidayA.religion]} {enc.holidayA.name}
                          </span>
                          <span className="text-ink-muted tabular-nums">
                            ({format(enc.dateA, 'd MMM', { locale: it })})
                          </span>
                          <span className="text-ink-muted" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold">
                            {RELIGION_EMOJIS[enc.holidayB.religion]} {enc.holidayB.name}
                          </span>
                          <span className="text-ink-muted tabular-nums">
                            ({format(enc.dateB, 'd MMM', { locale: it })})
                          </span>
                        </div>
                        <span className="font-semibold text-accent tabular-nums whitespace-nowrap">
                          {enc.dayGap === 0
                            ? 'Stesso giorno →'
                            : `A ${enc.dayGap} ${enc.dayGap === 1 ? 'giorno' : 'giorni'} →`}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <ComparisonColumn year={year} profile={profile} onSelectHoliday={onSelectHoliday} />
                <ComparisonColumn
                  year={year}
                  profile={compareProfile}
                  onSelectHoliday={onSelectHoliday}
                />
              </div>
            </div>
          ) : (
            /* Single Tradition Editorial View */
            <>
              {/* Coordinates Definition List */}
              <dl className="bg-surface p-5 rounded-xl border border-hairline grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-ink-muted flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-accent" />
                    <span>Origine e contesto</span>
                  </dt>
                  <dd className="text-ink font-medium">{profile.origin}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted flex items-center gap-1.5 mb-1">
                    <BookOpen className="w-3.5 h-3.5 text-accent" />
                    <span>Testi di riferimento</span>
                  </dt>
                  <dd className="text-ink font-medium">{profile.sacredTexts}</dd>
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-hairline">
                  <dt className="inline text-xs font-semibold text-ink-muted">Luogo di culto: </dt>
                  <dd className="inline text-sm text-ink font-medium">{profile.worshipPlace}</dd>
                </div>
              </dl>

              {/* Core Principles */}
              <section className="bg-surface p-5 rounded-xl border border-hairline">
                <h3 className="font-display text-base font-semibold text-ink mb-3.5">
                  Principi e caratteristiche essenziali
                </h3>
                <ul className="space-y-3">
                  {profile.corePrinciples.map((principle, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm text-ink-secondary leading-relaxed"
                    >
                      <span className="text-accent font-bold text-xs mt-1 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{principle}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Interreligious Dialogue Bridge */}
              <section className="bg-accent-soft p-5 rounded-xl border border-accent-border">
                <div className="flex items-center gap-2 text-accent font-semibold text-sm mb-1.5">
                  <MessageSquareHeart className="w-4 h-4" />
                  <h3>Ponte per il dialogo interreligioso</h3>
                </div>
                <p className="text-sm text-ink leading-relaxed">{profile.dialogueBridge}</p>
              </section>

              {/* Linked Year Holidays */}
              <section className="bg-surface p-5 rounded-xl border border-hairline">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-base font-semibold text-ink flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-accent" />
                    <span>Ricorrenze {year} in calendario</span>
                  </h3>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {relatedHolidays.length} date
                  </span>
                </div>

                <div className="divide-y divide-hairline">
                  {relatedHolidays.map((holiday) => {
                    const dateObj = parseISO(holiday.date);
                    const sameDayHolidays = getHolidaysForDateKey(holiday.date);
                    return (
                      <button
                        key={holiday.id}
                        type="button"
                        onClick={() => onSelectHoliday(dateObj, sameDayHolidays)}
                        className="w-full py-2.5 px-2 -mx-2 rounded-lg hover:bg-surface-hover transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-16 shrink-0 text-xs font-semibold text-ink-muted tabular-nums">
                            {format(dateObj, 'dd MMM', { locale: it })}
                          </span>
                          <span className="text-sm font-semibold text-ink group-hover:text-accent truncate">
                            {holiday.name}
                          </span>
                        </div>
                        <span className="text-xs text-accent font-medium shrink-0">
                          Apri scheda →
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function ComparisonColumn({
  year,
  profile,
  onSelectHoliday,
}: {
  year: number;
  profile: TraditionProfile;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}) {
  const holidays = useMemo(
    () =>
      getHolidaysForYear(year)
        .filter((h) => h.religion === profile.religion)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [year, profile.religion]
  );

  return (
    <div className="bg-surface rounded-xl border border-hairline overflow-hidden flex flex-col">
      <div
        className={cn(
          'px-5 py-3.5 font-display text-lg font-bold flex items-center gap-2',
          RELIGION_COLORS[profile.religion]
        )}
      >
        <span>{RELIGION_EMOJIS[profile.religion]}</span>
        <span>{profile.religion}</span>
      </div>

      <div className="p-5 space-y-4 text-sm flex-1">
        <div>
          <p className="text-xs font-semibold text-ink-muted mb-0.5">Origine</p>
          <p className="text-ink font-medium">{profile.origin}</p>
        </div>

        <div className="pt-3 border-t border-hairline">
          <p className="text-xs font-semibold text-ink-muted mb-0.5">Testi sacri</p>
          <p className="text-ink-secondary">{profile.sacredTexts}</p>
        </div>

        <div className="pt-3 border-t border-hairline">
          <p className="text-xs font-semibold text-ink-muted mb-0.5">Luogo di culto</p>
          <p className="text-ink-secondary">{profile.worshipPlace}</p>
        </div>

        <div className="pt-3 border-t border-hairline">
          <p className="text-xs font-semibold text-ink-muted mb-2">Principi chiave</p>
          <ul className="space-y-2 text-xs leading-relaxed text-ink-secondary">
            {profile.corePrinciples.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-accent font-bold tabular-nums shrink-0">
                  {String(i + 1).padStart(2, '0')}.
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-hairline">
          <p className="text-xs font-semibold text-accent mb-1">Ponte di dialogo</p>
          <p className="text-xs leading-relaxed text-ink-secondary">{profile.dialogueBridge}</p>
        </div>

        <div className="pt-3 border-t border-hairline">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-ink-muted">Festività {year}</p>
            <span className="text-xs text-ink-muted tabular-nums">{holidays.length} date</span>
          </div>
          <div className="divide-y divide-hairline">
            {holidays.map((h) => {
              const d = parseISO(h.date);
              const sameDay = getHolidaysForDateKey(h.date);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectHoliday(d, sameDay)}
                  className="w-full py-2 px-1.5 -mx-1.5 rounded-lg hover:bg-surface-hover flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer group"
                >
                  <span className="font-medium text-ink group-hover:text-accent truncate">
                    {h.name}
                  </span>
                  <span className="text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                    {format(d, 'd MMM', { locale: it })} →
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
