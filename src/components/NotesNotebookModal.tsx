import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { X, NotebookPen, Search, Download, Trash2, ArrowUpRight, FileText } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { HOLIDAYS_2026, Holiday, RELIGION_EMOJIS } from '../data/holidays';
import { useProgress } from '../context/ProgressContext';

interface NotesNotebookModalProps {
  onClose: () => void;
  onOpenDate: (date: Date, holidays: Holiday[]) => void;
}

export function NotesNotebookModal({ onClose, onOpenDate }: NotesNotebookModalProps) {
  const { getAllNotesSorted, saveNote } = useProgress();
  const [query, setQuery] = useState('');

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

  const allNotes = getAllNotesSorted();

  const enrichedNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allNotes
      .map((item) => {
        const dateObj = parseISO(item.dateKey);
        const dayHolidays = HOLIDAYS_2026.filter((h) => h.date === item.dateKey);
        const dateLabel = format(dateObj, 'EEEE d MMMM yyyy', { locale: it });
        return { ...item, dateObj, dayHolidays, dateLabel };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.text.toLowerCase().includes(q) ||
          item.dateLabel.toLowerCase().includes(q) ||
          item.dayHolidays.some(
            (h) => h.name.toLowerCase().includes(q) || h.religion.toLowerCase().includes(q)
          )
        );
      });
  }, [allNotes, query]);

  const triggerDownload = (formatType: 'txt' | 'md') => {
    if (allNotes.length === 0) return;

    const lines: string[] =
      formatType === 'md'
        ? ['# EduReligioni 2026 — Quaderno Appunti', '']
        : ['EDURELIGIONI 2026 — QUADERNO APPUNTI', '====================================', ''];

    allNotes.forEach(({ dateKey, text }) => {
      const dateLabel = format(parseISO(dateKey), 'EEEE d MMMM yyyy', { locale: it });
      const dayHolidays = HOLIDAYS_2026.filter((h) => h.date === dateKey);
      const subject =
        dayHolidays.length > 0
          ? dayHolidays.map((h) => `${h.name} (${h.religion})`).join(' + ')
          : 'Spunto interreligioso quotidiano';

      if (formatType === 'md') {
        lines.push(`## ${dateLabel} — ${subject}`);
        lines.push('');
        lines.push(text.trim());
        lines.push('');
      } else {
        const header = `${dateLabel.toUpperCase()} · ${subject}`;
        lines.push(header);
        lines.push('-'.repeat(Math.min(header.length, 64)));
        lines.push(text.trim());
        lines.push('');
      }
    });

    const mime =
      formatType === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8';
    const blob = new Blob([lines.join('\n')], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `appunti-edureligioni-2026.${formatType}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Quaderno appunti per la lezione"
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
        className="relative w-full max-w-2xl bg-white dark:bg-[#1A1815] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-stone-200 dark:border-stone-800"
      >
        {/* Header */}
        <div className="shrink-0 p-6 sm:p-7 bg-stone-900 dark:bg-[#141210] text-white flex items-start justify-between gap-4 border-b border-stone-800">
          <div>
            <div className="text-xs font-semibold tracking-wide text-amber-300/90 mb-1.5 flex items-center gap-2">
              <NotebookPen className="w-4 h-4 shrink-0" />
              <span>Archivio personale docente</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-stone-300">
                {allNotes.length} {allNotes.length === 1 ? 'nota' : 'note'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Quaderno Appunti 2026
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer shrink-0"
            title="Chiudi (Esc)"
            aria-label="Chiudi Quaderno Appunti"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        {allNotes.length > 0 && (
          <div className="shrink-0 px-6 py-3.5 bg-stone-100/80 dark:bg-stone-900/80 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtra nei tuoi appunti..."
                aria-label="Filtra nei tuoi appunti"
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-[#1A1815] border border-stone-200 dark:border-stone-800 rounded-lg text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1D3B8B]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => triggerDownload('txt')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-[#1D3B8B] dark:hover:border-blue-400 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.txt</span>
              </button>
              <button
                type="button"
                onClick={() => triggerDownload('md')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D3B8B] hover:bg-[#162F72] dark:bg-blue-600 dark:hover:bg-blue-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Markdown</span>
              </button>
            </div>
          </div>
        )}

        {/* Notes List */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 bg-[#F9F7F2] dark:bg-[#11100E] space-y-4">
          {allNotes.length === 0 ? (
            <div className="bg-white dark:bg-[#1A1815] p-8 rounded-2xl border border-stone-200/90 dark:border-stone-800 text-center space-y-2">
              <NotebookPen className="w-8 h-8 text-amber-600/70 dark:text-amber-400/70 mx-auto mb-2" />
              <p className="font-display text-lg font-semibold text-stone-900 dark:text-white">
                Nessun appunto salvato
              </p>
              <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
                Apri una qualsiasi data del calendario e usa la sezione «Appunti per la lezione»
                per salvare scalette, collegamenti o spunti per la classe.
              </p>
            </div>
          ) : enrichedNotes.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-8">
              Nessun appunto corrisponde alla ricerca «{query.trim()}».
            </p>
          ) : (
            enrichedNotes.map((item) => (
              <article
                key={item.dateKey}
                className="bg-white dark:bg-[#1A1815] p-5 rounded-2xl border border-stone-200/90 dark:border-stone-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 capitalize tabular-nums">
                      {item.dateLabel}
                    </p>
                    <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white mt-0.5">
                      {item.dayHolidays.length > 0
                        ? item.dayHolidays
                            .map((h) => `${RELIGION_EMOJIS[h.religion]} ${h.name}`)
                            .join(' · ')
                        : 'Spunto interreligioso quotidiano'}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDate(item.dateObj, item.dayHolidays)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-[#1D3B8B] hover:text-white dark:hover:bg-blue-600 text-xs font-semibold text-stone-700 dark:text-stone-200 transition-colors cursor-pointer"
                    >
                      <span>Apri</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => saveNote(item.dateKey, '')}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      title="Elimina appunto"
                      aria-label={`Elimina appunto del ${item.dateLabel}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={item.text}
                  onChange={(e) => saveNote(item.dateKey, e.target.value)}
                  rows={3}
                  aria-label={`Modifica appunto del ${item.dateLabel}`}
                  className="w-full p-3 rounded-xl bg-[#F9F7F2] dark:bg-[#11100E] border border-stone-200/90 dark:border-stone-800 text-sm text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-[#1D3B8B] resize-y leading-relaxed"
                />
              </article>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
