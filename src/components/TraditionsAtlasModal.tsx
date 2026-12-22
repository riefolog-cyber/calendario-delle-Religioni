import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Compass, BookOpen, MapPin, MessageSquareHeart, CalendarDays } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  HOLIDAYS_2026,
  Holiday,
  RELIGION_COLORS,
  RELIGION_EMOJIS,
  Religion,
} from '../data/holidays';
import { TRADITION_PROFILES } from '../data/traditionsGuide';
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

  const relatedHolidays = HOLIDAYS_2026.filter((h) => h.religion === selectedReligion).sort(
    (a, b) => a.date.localeCompare(b.date)
  );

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
        className="absolute inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200 dark:border-slate-800"
      >
        {/* Header */}
        <div
          className={cn(
            'p-6 sm:p-7 flex items-start justify-between gap-4 transition-colors duration-200',
            RELIGION_COLORS[selectedReligion]
          )}
        >
          <div>
            <div className="text-xs font-semibold tracking-wide opacity-90 mb-1.5 flex items-center gap-2">
              <Compass className="w-4 h-4 shrink-0" />
              <span>Atlante comparativo per la classe</span>
              <span aria-hidden="true">·</span>
              <span>8 tradizioni</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
              <span>{RELIGION_EMOJIS[selectedReligion]}</span>
              <span>{selectedReligion}</span>
            </h2>
          </div>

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

        {/* Tradition Tabs */}
        <div className="bg-slate-100 dark:bg-slate-800/70 px-6 pt-3 flex gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          {TRADITION_PROFILES.map((item) => {
            const isActive = item.religion === selectedReligion;
            return (
              <button
                key={item.religion}
                type="button"
                onClick={() => setSelectedReligion(item.religion)}
                className={cn(
                  'px-3.5 py-2 rounded-t-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer',
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-t border-x border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                <span>{RELIGION_EMOJIS[item.religion]}</span>
                <span>{item.religion}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 space-y-6">
          {/* Coordinates Grid */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Origine e contesto</span>
              </div>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{profile.origin}</p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Testi di riferimento</span>
              </div>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{profile.sacredTexts}</p>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Luogo di culto:{' '}
              </span>
              <span className="text-sm text-slate-800 dark:text-slate-200 font-medium">
                {profile.worshipPlace}
              </span>
            </div>
          </div>

          {/* Core Principles */}
          <section className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3.5">
              Principi e caratteristiche essenziali
            </h3>
            <ul className="space-y-3">
              {profile.corePrinciples.map((principle, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                >
                  <span className="text-indigo-600 dark:text-indigo-400 font-bold text-xs mt-1 tabular-nums shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{principle}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Interreligious Dialogue Bridge */}
          <section className="bg-indigo-50/80 dark:bg-indigo-950/30 p-5 rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50">
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-semibold text-sm mb-1.5">
              <MessageSquareHeart className="w-4 h-4" />
              <h3>Ponte per il dialogo interreligioso</h3>
            </div>
            <p className="text-sm text-slate-800 dark:text-indigo-100 leading-relaxed">
              {profile.dialogueBridge}
            </p>
          </section>

          {/* Linked 2026 Holidays */}
          <section className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Ricorrenze 2026 in calendario</span>
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {relatedHolidays.length} date
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {relatedHolidays.map((holiday) => {
                const dateObj = parseISO(holiday.date);
                const sameDayHolidays = HOLIDAYS_2026.filter((h) => h.date === holiday.date);
                return (
                  <button
                    key={holiday.id}
                    type="button"
                    onClick={() => onSelectHoliday(dateObj, sameDayHolidays)}
                    className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-16 shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {format(dateObj, 'dd MMM', { locale: it })}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate">
                        {holiday.name}
                      </span>
                    </div>
                    <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium shrink-0">
                      Apri scheda →
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </motion.div>
    </div>
  );
}
