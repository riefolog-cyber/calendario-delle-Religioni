import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  X,
  NotebookPen,
  Search,
  Download,
  Trash2,
  ArrowUpRight,
  FileText,
  Copy,
  Check,
  Upload,
  HardDriveDownload,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { Holiday, RELIGION_EMOJIS, getHolidaysForDateKey } from '../data/holidays';
import { useProgress } from '../context/ProgressContext';
import { copyTextToClipboard } from '../lib/clipboard';
import { downloadTextFile } from '../lib/download';
import { useModalBehavior } from '../lib/useModalBehavior';
import { cn } from '../lib/utils';

interface NotesNotebookModalProps {
  selectedYear?: number;
  onClose: () => void;
  onOpenDate: (date: Date, holidays: Holiday[]) => void;
}

export function NotesNotebookModal({
  selectedYear,
  onClose,
  onOpenDate,
}: NotesNotebookModalProps) {
  const { getAllNotesSorted, saveNote, exportBackupJson, importBackupJson } = useProgress();
  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const copyTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dialogRef = useModalBehavior(onClose);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const allNotes = getAllNotesSorted();

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    allNotes.forEach((n) => {
      const y = Number(n.dateKey.slice(0, 4));
      if (!Number.isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [allNotes]);

  const activeYearFilter =
    yearFilter !== 'all' && availableYears.includes(yearFilter) ? yearFilter : 'all';

  const scopedNotes = useMemo(() => {
    if (activeYearFilter === 'all') return allNotes;
    const prefix = `${activeYearFilter}-`;
    return allNotes.filter((n) => n.dateKey.startsWith(prefix));
  }, [allNotes, activeYearFilter]);

  const enrichedNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedNotes
      .map((item) => {
        const dateObj = parseISO(item.dateKey);
        const dayHolidays = getHolidaysForDateKey(item.dateKey);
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
  }, [scopedNotes, query]);

  const exportYearSuffix =
    activeYearFilter !== 'all'
      ? String(activeYearFilter)
      : availableYears.length === 1
        ? String(availableYears[0])
        : selectedYear
          ? `${selectedYear}-archivio`
          : 'archivio';

  const buildNotesDocument = (formatType: 'txt' | 'md'): string => {
    const headingYear =
      activeYearFilter !== 'all'
        ? ` ${activeYearFilter}`
        : availableYears.length === 1
          ? ` ${availableYears[0]}`
          : '';
    const lines: string[] =
      formatType === 'md'
        ? [`# EduReligioni${headingYear} — Quaderno Appunti`, '']
        : [`EDURELIGIONI${headingYear} — QUADERNO APPUNTI`, '====================================', ''];

    scopedNotes.forEach(({ dateKey, text }) => {
      const dateLabel = format(parseISO(dateKey), 'EEEE d MMMM yyyy', { locale: it });
      const dayHolidays = getHolidaysForDateKey(dateKey);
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

    return lines.join('\n');
  };

  const handleCopyAll = async () => {
    if (scopedNotes.length === 0) return;
    const ok = await copyTextToClipboard(buildNotesDocument('txt'));
    if (!ok) return;
    setCopiedAll(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedAll(false);
      copyTimerRef.current = null;
    }, 2500);
  };

  const triggerDownload = (formatType: 'txt' | 'md') => {
    if (scopedNotes.length === 0) return;
    const content = buildNotesDocument(formatType);
    const mime =
      formatType === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8';
    downloadTextFile(`appunti-edureligioni-${exportYearSuffix}.${formatType}`, content, mime);
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    downloadTextFile(
      `edureligioni-backup-${format(new Date(), 'yyyy-MM-dd')}.json`,
      json,
      'application/json;charset=utf-8'
    );
    setBackupNotice({ kind: 'ok', text: 'Backup JSON salvato sul dispositivo.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const res = importBackupJson(raw);
      if (res.ok) {
        const parts = [
          `${res.importedNotes} ${res.importedNotes === 1 ? 'appunto' : 'appunti'}`,
          `${res.importedDates} giorni esplorati`,
          res.importedQuizzes > 0 ? `${res.importedQuizzes} quiz` : null,
        ].filter(Boolean);
        setBackupNotice({
          kind: 'ok',
          text: `Backup importato: ${parts.join(', ')} uniti al diario.`,
        });
      } else {
        setBackupNotice({ kind: 'err', text: res.error || 'Impossibile importare il backup.' });
      }
    } catch {
      setBackupNotice({ kind: 'err', text: 'Errore nella lettura del file selezionato.' });
    }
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
            <div className="text-xs font-semibold tracking-wide text-amber-300/90 mb-1.5 flex items-center gap-2">
              <NotebookPen className="w-4 h-4 shrink-0" />
              <span>Archivio personale docente</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-white/75">
                {allNotes.length} {allNotes.length === 1 ? 'nota' : 'note'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Quaderno Appunti
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Chiudi (Esc)"
            aria-label="Chiudi Quaderno Appunti"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hidden JSON backup file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFile}
          className="sr-only"
          aria-label="Seleziona file di backup JSON EduReligioni"
        />

        {/* Portable Backup Bar (always accessible to import/export across classroom devices) */}
        <div className="shrink-0 px-6 py-2.5 bg-surface border-b border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-ink-muted">
            Trasferisci diario e appunti tra casa e LIM in classe
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-subtle hover:bg-surface-hover border border-hairline text-ink-secondary hover:text-ink font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <HardDriveDownload className="w-3.5 h-3.5 text-accent" />
              <span>Salva backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-subtle hover:bg-surface-hover border border-hairline text-ink-secondary hover:text-ink font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-ochre" />
              <span>Importa backup</span>
            </button>
          </div>
        </div>

        {backupNotice && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              'shrink-0 px-6 py-2.5 text-xs font-medium border-b flex items-center justify-between gap-3',
              backupNotice.kind === 'ok'
                ? 'bg-success-soft text-success-ink border-success-border'
                : 'bg-danger-soft text-danger-ink border-danger-border'
            )}
          >
            <span>{backupNotice.text}</span>
            <button
              type="button"
              onClick={() => setBackupNotice(null)}
              className="underline underline-offset-2 cursor-pointer shrink-0"
            >
              Chiudi
            </button>
          </div>
        )}

        {/* Toolbar */}
        {allNotes.length > 0 && (
          <div className="shrink-0 px-6 py-3.5 bg-surface-subtle border-b border-hairline space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtra nei tuoi appunti..."
                  aria-label="Filtra nei tuoi appunti"
                  className="w-full pl-8 pr-3 py-1.5 bg-surface border border-hairline rounded-lg text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink-secondary hover:text-ink hover:border-accent transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAll ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Copiati</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copia</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload('txt')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink-secondary hover:text-ink hover:border-accent transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload('md')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-solid hover:bg-accent-solid-hover text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Markdown</span>
                </button>
              </div>
            </div>

            {availableYears.length > 1 && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
                role="group"
                aria-label="Filtra appunti per anno"
              >
                <button
                  type="button"
                  onClick={() => setYearFilter('all')}
                  aria-pressed={activeYearFilter === 'all'}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    activeYearFilter === 'all'
                      ? 'bg-accent-solid text-white font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                  )}
                >
                  Tutti gli anni ({allNotes.length})
                </button>
                {availableYears.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYearFilter(y)}
                    aria-pressed={activeYearFilter === y}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap',
                      activeYearFilter === y
                        ? 'bg-accent-solid text-white font-semibold'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                    )}
                  >
                    {y}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notes List */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 bg-canvas space-y-4">
          {allNotes.length === 0 ? (
            <div className="bg-surface p-8 rounded-xl border border-hairline text-center space-y-2">
              <NotebookPen className="w-8 h-8 text-ochre mx-auto mb-2" />
              <p className="font-display text-lg font-semibold text-ink">Nessun appunto salvato</p>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                Apri una qualsiasi data del calendario e usa la sezione «Appunti per la lezione»
                per salvare scalette, collegamenti o spunti per la classe.
              </p>
            </div>
          ) : enrichedNotes.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-sm text-ink-muted">
                Nessun appunto corrisponde alla ricerca «{query.trim()}».
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setYearFilter('all');
                }}
                className="text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
              >
                Mostra tutti gli appunti
              </button>
            </div>
          ) : (
            enrichedNotes.map((item) => (
              <article
                key={item.dateKey}
                className="bg-surface p-5 rounded-xl border border-hairline space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink-muted capitalize tabular-nums">
                      {item.dateLabel}
                    </p>
                    <h3 className="font-display text-base font-semibold text-ink mt-0.5">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-muted hover:bg-accent-solid hover:text-white text-xs font-semibold text-ink transition-colors cursor-pointer"
                    >
                      <span>Apri</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteKey === item.dateKey ? (
                      <div className="inline-flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            saveNote(item.dateKey, '');
                            setConfirmDeleteKey(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold cursor-pointer"
                        >
                          Elimina
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(null)}
                          className="px-2 py-1 rounded-lg text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Annulla
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(item.dateKey)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        title="Elimina appunto"
                        aria-label={`Elimina appunto del ${item.dateLabel}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  value={item.text}
                  onChange={(e) => saveNote(item.dateKey, e.target.value)}
                  rows={3}
                  aria-label={`Modifica appunto del ${item.dateLabel}`}
                  className="w-full p-3 rounded-lg bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-y leading-relaxed"
                />
              </article>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
