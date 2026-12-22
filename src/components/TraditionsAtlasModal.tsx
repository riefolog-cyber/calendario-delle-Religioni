import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  HOLIDAYS_2026,
  Holiday,
  RELIGION_COLORS,
  RELIGION_HEX_COLORS,
  RELIGION_EMOJIS,
  Religion,
} from '../data/holidays';
import { TRADITION_PROFILES, TraditionProfile } from '../data/traditionsGuide';
import { cn } from '../lib/utils';

interface TraditionsAtlasModalProps {
  initialReligion?: Religion;
  onClose: () => void;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}

export function TraditionsAtlasModal({
  initialReligion = 'Cristianesimo',
  onClose,
  onSelectHoliday,
}: TraditionsAtlasModalProps) {
  const [selectedReligion, setSelectedReligion] = useState<Religion>(initialReligion);
  const [compareReligion, setCompareReligion] = useState<Religion | null>(null);
  const [copiedComparison, setCopiedComparison] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const profile =
    TRADITION_PROFILES.find((p) => p.religion === selectedReligion) || TRADITION_PROFILES[0];

  const compareProfile = compareReligion
    ? TRADITION_PROFILES.find((p) => p.religion === compareReligion) || null
    : null;

  const relatedHolidays = HOLIDAYS_2026.filter((h) => h.religion === selectedReligion).sort(
    (a, b) => a.date.localeCompare(b.date)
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
      '',
      '(EduReligioni 2026)',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedComparison(true);
      setTimeout(() => setCopiedComparison(false), 2500);
    } catch {
      // Clipboard unavailable
    }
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
        className="absolute inset-0 bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          'relative w-full bg-white dark:bg-[#1A1815] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-stone-200 dark:border-stone-800 transition-[max-width] duration-200',
          compareProfile ? 'max-w-5xl' : 'max-w-3xl'
        )}
      >
        {/* Header */}
        <div
          className={cn(
            'shrink-0 p-5 sm:p-6 flex items-start justify-between gap-4 transition-colors duration-200',
            compareProfile ? 'bg-stone-900 dark:bg-[#141210] text-white' : RELIGION_COLORS[selectedReligion]
          )}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide opacity-90 mb-1.5 flex items-center gap-2">
              <Compass className="w-4 h-4 shrink-0" />
              <span>Atlante comparativo per la classe</span>
              <span aria-hidden="true">·</span>
              <span>8 tradizioni</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex flex-wrap items-center gap-2.5">
              {compareProfile ? (
                <>
                  <span>
                    {RELIGION_EMOJIS[profile.religion]} {profile.religion}
                  </span>
                  <span className="text-base font-sans font-normal opacity-60">a confronto con</span>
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors text-white bg-white/15 hover:bg-white/25 cursor-pointer whitespace-nowrap"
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
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors text-white cursor-pointer whitespace-nowrap',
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
              className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer shrink-0"
              title="Chiudi (Esc)"
              aria-label="Chiudi Atlante"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tradition Selector Grid (or Dual Selector in Compare Mode) */}
        {!compareProfile ? (
          <div
            className="shrink-0 bg-stone-100/90 dark:bg-[#141210] px-5 sm:px-6 py-3 border-b border-stone-200/90 dark:border-stone-800 grid grid-cols-2 sm:grid-cols-4 gap-1.5"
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
                    'px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B8B] dark:focus-visible:ring-blue-400',
                    isActive
                      ? 'bg-white dark:bg-[#1A1815] text-stone-950 dark:text-white border-stone-300 dark:border-stone-700 shadow-xs font-semibold'
                      : 'bg-transparent border-transparent text-stone-600 dark:text-stone-400 hover:bg-white/60 dark:hover:bg-stone-800/60 hover:text-stone-900 dark:hover:text-stone-100 font-medium'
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
          <div className="shrink-0 bg-stone-100/90 dark:bg-[#141210] px-5 sm:px-6 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-stone-200/90 dark:border-stone-800">
            <label className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-400">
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
                className="flex-1 bg-white dark:bg-[#1A1815] text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D3B8B] cursor-pointer"
              >
                {TRADITION_PROFILES.map((p) => (
                  <option key={p.religion} value={p.religion}>
                    {RELIGION_EMOJIS[p.religion]} {p.religion}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-400">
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
                className="flex-1 bg-white dark:bg-[#1A1815] text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D3B8B] cursor-pointer"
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
        <div className="p-6 sm:p-7 overflow-y-auto flex-1 min-h-0 bg-[#F9F7F2] dark:bg-[#11100E] text-stone-900 dark:text-stone-100 space-y-6">
          {compareProfile ? (
            /* Side-by-Side Comparison Table */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ComparisonColumn profile={profile} onSelectHoliday={onSelectHoliday} />
              <ComparisonColumn profile={compareProfile} onSelectHoliday={onSelectHoliday} />
            </div>
          ) : (
            /* Single Tradition Editorial View */
            <>
              {/* Coordinates Definition List */}
              <dl className="bg-white dark:bg-[#1A1815] p-5 rounded-2xl border border-stone-200/90 dark:border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-stone-500 dark:text-stone-400 flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
                    <span>Origine e contesto</span>
                  </dt>
                  <dd className="text-stone-800 dark:text-stone-200 font-medium">{profile.origin}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-stone-500 dark:text-stone-400 flex items-center gap-1.5 mb-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#1D3B8B] dark:text-blue-400" />
                    <span>Testi di riferimento</span>
                  </dt>
                  <dd className="text-stone-800 dark:text-stone-200 font-medium">
                    {profile.sacredTexts}
                  </dd>
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-stone-100 dark:border-stone-800">
                  <dt className="inline text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Luogo di culto:{' '}
                  </dt>
                  <dd className="inline text-sm text-stone-800 dark:text-stone-200 font-medium">
                    {profile.worshipPlace}
                  </dd>
                </div>
              </dl>

              {/* Core Principles */}
              <section className="bg-white dark:bg-[#1A1815] p-5 rounded-2xl border border-stone-200/90 dark:border-stone-800">
                <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white mb-3.5">
                  Principi e caratteristiche essenziali
                </h3>
                <ul className="space-y-3">
                  {profile.corePrinciples.map((principle, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm text-stone-700 dark:text-stone-300 leading-relaxed"
                    >
                      <span className="text-[#1D3B8B] dark:text-blue-400 font-bold text-xs mt-1 tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{principle}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Interreligious Dialogue Bridge */}
              <section className="bg-[#1D3B8B]/[0.05] dark:bg-blue-950/25 p-5 rounded-2xl border border-[#1D3B8B]/15 dark:border-blue-900/40">
                <div className="flex items-center gap-2 text-[#1D3B8B] dark:text-blue-300 font-semibold text-sm mb-1.5">
                  <MessageSquareHeart className="w-4 h-4" />
                  <h3>Ponte per il dialogo interreligioso</h3>
                </div>
                <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                  {profile.dialogueBridge}
                </p>
              </section>

              {/* Linked 2026 Holidays */}
              <section className="bg-white dark:bg-[#1A1815] p-5 rounded-2xl border border-stone-200/90 dark:border-stone-800">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-[#1D3B8B] dark:text-blue-400" />
                    <span>Ricorrenze 2026 in calendario</span>
                  </h3>
                  <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    {relatedHolidays.length} date
                  </span>
                </div>

                <div className="divide-y divide-stone-100 dark:divide-stone-800/70">
                  {relatedHolidays.map((holiday) => {
                    const dateObj = parseISO(holiday.date);
                    const sameDayHolidays = HOLIDAYS_2026.filter((h) => h.date === holiday.date);
                    return (
                      <button
                        key={holiday.id}
                        type="button"
                        onClick={() => onSelectHoliday(dateObj, sameDayHolidays)}
                        className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800/60 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-16 shrink-0 text-xs font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
                            {format(dateObj, 'dd MMM', { locale: it })}
                          </span>
                          <span className="text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-[#1D3B8B] dark:group-hover:text-blue-400 truncate">
                            {holiday.name}
                          </span>
                        </div>
                        <span className="text-xs text-[#1D3B8B] dark:text-blue-400 font-medium shrink-0">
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
  profile,
  onSelectHoliday,
}: {
  profile: TraditionProfile;
  onSelectHoliday: (date: Date, holidays: Holiday[]) => void;
}) {
  const holidays = HOLIDAYS_2026.filter((h) => h.religion === profile.religion).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return (
    <div className="bg-white dark:bg-[#1A1815] rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden flex flex-col">
      <div className={cn('px-5 py-3.5 font-display text-lg font-bold flex items-center gap-2', RELIGION_COLORS[profile.religion])}>
        <span>{RELIGION_EMOJIS[profile.religion]}</span>
        <span>{profile.religion}</span>
      </div>

      <div className="p-5 space-y-4 text-sm flex-1">
        <div>
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-0.5">Origine</p>
          <p className="text-stone-800 dark:text-stone-200 font-medium">{profile.origin}</p>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-0.5">Testi sacri</p>
          <p className="text-stone-800 dark:text-stone-200">{profile.sacredTexts}</p>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-0.5">Luogo di culto</p>
          <p className="text-stone-800 dark:text-stone-200">{profile.worshipPlace}</p>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">Principi chiave</p>
          <ul className="space-y-2 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
            {profile.corePrinciples.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#1D3B8B] dark:text-blue-400 font-bold tabular-nums shrink-0">
                  0{i + 1}.
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800">
          <p className="text-xs font-semibold text-[#1D3B8B] dark:text-blue-300 mb-1">
            Ponte di dialogo
          </p>
          <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
            {profile.dialogueBridge}
          </p>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Festività 2026
            </p>
            <span className="text-xs text-stone-400 dark:text-stone-500 tabular-nums">
              {holidays.length} date
            </span>
          </div>
          <div className="divide-y divide-stone-100 dark:divide-stone-800/70">
            {holidays.map((h) => {
              const d = parseISO(h.date);
              const sameDay = HOLIDAYS_2026.filter((x) => x.date === h.date);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectHoliday(d, sameDay)}
                  className="w-full py-2 px-1.5 -mx-1.5 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-800/60 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer group"
                >
                  <span className="font-medium text-stone-800 dark:text-stone-200 group-hover:text-[#1D3B8B] dark:group-hover:text-blue-400 truncate">
                    {h.name}
                  </span>
                  <span className="text-stone-500 dark:text-stone-400 tabular-nums whitespace-nowrap shrink-0">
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
