import React, { useEffect, useState, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  X,
  BookOpen,
  Sparkles,
  Link as LinkIcon,
  MessageCircleQuestion,
  CheckCircle2,
  XCircle,
  Sun,
  Share2,
  Check,
  Calendar as CalendarIcon,
  HelpCircle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Printer,
  RefreshCw,
  Maximize2,
  Minimize2,
  NotebookPen,
  Link2,
  Compass,
  ArrowRight,
  Download,
  History,
} from 'lucide-react';
import {
  Holiday,
  Religion,
  RELIGION_COLORS,
  RELIGION_EMOJIS,
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
  getHolidayDatesAcrossYears,
  getHolidayCalendarSystemNote,
} from '../data/holidays';
import {
  getHolidayInsight,
  HolidayInsight,
  getDailyReflection,
  DailyReflection,
} from '../services/gemini';
import { getThemeImage } from '../assets/reflectionImages';
import { useProgress } from '../context/ProgressContext';
import { copyTextToClipboard } from '../lib/clipboard';
import { downloadTextFile } from '../lib/download';
import { useModalBehavior } from '../lib/useModalBehavior';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface HolidayModalProps {
  date: Date;
  holidays: Holiday[];
  onClose: () => void;
  onNavigateDay: (offset: number) => void;
  onJumpToDate?: (date: Date, preferredHoliday?: Holiday) => void;
  onOpenAtlas?: (religion: Religion) => void;
}

export function HolidayModal({
  date,
  holidays,
  onClose,
  onNavigateDay,
  onJumpToDate,
  onOpenAtlas,
}: HolidayModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [insight, setInsight] = useState<HolidayInsight | null>(null);
  const [dailyReflection, setDailyReflection] = useState<DailyReflection | null>(null);
  const [contentSource, setContentSource] = useState<'ai' | 'curated'>('ai');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [refreshState, setRefreshState] = useState<{ key: string; nonce: number } | null>(null);
  const [readingProgress, setReadingProgress] = useState(0);

  // LIM / Classroom projection large text toggle
  const [largeText, setLargeText] = useState(false);

  // Teacher lesson notes collapsible state
  const [notesOpen, setNotesOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Quiz state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const { markExplored, recordQuizAttempt, getNote, saveNote } = useProgress();
  const dialogRef = useModalBehavior(onClose, false);

  const dateKey = format(date, 'yyyy-MM-dd');
  const currentYear = date.getFullYear();
  const canGoPrev = dateKey > `${MIN_CALENDAR_YEAR}-01-01`;
  const canGoNext = dateKey < `${MAX_CALENDAR_YEAR}-12-31`;

  const isDailyReflection = holidays.length === 0;
  const safeIndex = activeIndex < holidays.length ? activeIndex : 0;
  const activeHoliday = isDailyReflection ? null : holidays[safeIndex];
  const activeHolidayId = activeHoliday?.id ?? '';
  const activeHolidayName = activeHoliday?.name ?? '';
  const activeHolidayReligion = activeHoliday?.religion ?? null;
  const currentNote = getNote(dateKey);
  const currentRequestKey = isDailyReflection
    ? `daily:${dateKey}`
    : `holiday:${activeHolidayId}`;
  const forceRefresh = refreshState !== null && refreshState.key === currentRequestKey;
  const refreshNonce = forceRefresh ? refreshState.nonce : 0;

  const multiYearDates = useMemo(
    () =>
      activeHolidayName && activeHolidayReligion
        ? getHolidayDatesAcrossYears(activeHolidayName, activeHolidayReligion)
        : [],
    [activeHolidayName, activeHolidayReligion]
  );

  const calendarSystemNote = useMemo(
    () =>
      activeHolidayName && activeHolidayReligion
        ? getHolidayCalendarSystemNote(activeHolidayName, activeHolidayReligion)
        : '',
    [activeHolidayName, activeHolidayReligion]
  );

  // Clean up feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Reset active tab, refresh state, and scroll position when date changes
  useEffect(() => {
    setActiveIndex(0);
    setRefreshState(null);
    setImgError(false);
    setReadingProgress(0);
    setNotesOpen(getNote(dateKey).trim().length > 0);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [dateKey, getNote]);

  // Reset image fallback state if theme updates after manual refresh
  useEffect(() => {
    setImgError(false);
  }, [dailyReflection?.tema]);

  // Single unified effect for initial load and manual refresh/retry
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setInsight(null);
    setDailyReflection(null);
    setSelectedOption(null);
    setShowResult(false);
    setCopyFeedback(null);
    setReadingProgress(0);

    const run = async () => {
      try {
        if (isDailyReflection) {
          const res = await getDailyReflection(dateKey, forceRefresh);
          if (!cancelled) {
            setDailyReflection(res.data);
            setContentSource(res.source);
            markExplored(dateKey);
          }
        } else if (activeHolidayName && activeHolidayReligion) {
          const res = await getHolidayInsight(
            activeHolidayName,
            activeHolidayReligion,
            forceRefresh
          );
          if (!cancelled) {
            setInsight(res.data);
            setContentSource(res.source);
            markExplored(dateKey);
          }
        }
      } catch {
        if (!cancelled) {
          setError('Impossibile caricare i contenuti didattici. Riprova tra qualche istante.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [
    activeHolidayId,
    activeHolidayName,
    activeHolidayReligion,
    dateKey,
    isDailyReflection,
    markExplored,
    forceRefresh,
    refreshNonce,
  ]);

  const triggerRefresh = () => {
    setRefreshState((prev) => ({
      key: currentRequestKey,
      nonce: prev && prev.key === currentRequestKey ? prev.nonce + 1 : 1,
    }));
  };

  // Keyboard shortcuts: Escape to close, plain Left/Right arrows for day navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return;
      }

      if (e.key === 'ArrowLeft' && !loading && canGoPrev) {
        onNavigateDay(-1);
      } else if (e.key === 'ArrowRight' && !loading && canGoNext) {
        onNavigateDay(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNavigateDay, loading, canGoPrev, canGoNext]);

  const handleTabChange = (idx: number) => {
    setActiveIndex(idx);
    setRefreshState(null);
    setSelectedOption(null);
    setShowResult(false);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuizSubmit = () => {
    if (selectedOption === null) return;
    setShowResult(true);

    const activeQuiz = isDailyReflection ? dailyReflection?.quiz : insight?.quiz;
    if (activeQuiz) {
      const quizKey = isDailyReflection
        ? `daily:${dateKey}`
        : `holiday:${dateKey}:${activeHoliday?.id || ''}`;
      recordQuizAttempt(quizKey, selectedOption === activeQuiz.rispostaCorretta);
    }
  };

  const handleRetryQuiz = () => {
    setSelectedOption(null);
    setShowResult(false);
  };

  const writeClipboard = async (text: string, feedbackMessage: string) => {
    const copied = await copyTextToClipboard(text);
    if (!copied) return;
    setCopyFeedback(feedbackMessage);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      copyTimerRef.current = null;
    }, 2500);
  };

  const handleCopySummary = async () => {
    const dateFormatted = format(date, 'd MMMM yyyy', { locale: it });
    let textToCopy = '';

    if (isDailyReflection && dailyReflection) {
      textToCopy = `SPUNTO INTERRELIGIOSO DEL GIORNO (${dateFormatted})\nTema: ${dailyReflection.tema}\n\n"${dailyReflection.citazione.testo}"\n— ${dailyReflection.citazione.autore} (${dailyReflection.citazione.tradizione})\n\nDomanda per la classe:\n"${dailyReflection.domanda}"\n\n(EduReligioni)`;
    } else if (activeHoliday && insight) {
      textToCopy = `FESTIVITÀ: ${activeHoliday.name} (${activeHoliday.religion}) · ${dateFormatted}\n\n${insight.significato}\n\nSpunto di riflessione per la classe:\n"${insight.domanda}"\n\n(EduReligioni)`;
    }

    if (!textToCopy) return;
    await writeClipboard(textToCopy, 'Spunto copiato negli appunti');
  };

  const handleCopyDirectLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${dateKey}`;
    await writeClipboard(shareUrl, 'Link diretto alla scheda copiato');
  };

  const handleScrollProgress = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 20) {
      setReadingProgress(0);
      return;
    }
    setReadingProgress(Math.min(1, Math.max(0, el.scrollTop / maxScroll)));
  };

  const handleDownloadHandout = () => {
    const dateFormatted = format(date, 'EEEE d MMMM yyyy', { locale: it });
    const lines: string[] = [];

    if (isDailyReflection && dailyReflection) {
      lines.push(`# Spunto Interreligioso del Giorno — ${dateFormatted}`);
      lines.push('');
      lines.push(`**Tema:** ${dailyReflection.tema}`);
      lines.push('');
      lines.push(dailyReflection.riflessione);
      lines.push('');
      lines.push(`> «${dailyReflection.citazione.testo}»`);
      lines.push(`> — **${dailyReflection.citazione.autore}** (${dailyReflection.citazione.tradizione})`);
      lines.push('');
      lines.push('## Spunto di discussione per la classe');
      lines.push(`«${dailyReflection.domanda}»`);
      if (currentNote.trim()) {
        lines.push('');
        lines.push('## Appunti per la lezione');
        lines.push(currentNote.trim());
      }
      if (dailyReflection.quiz) {
        lines.push('');
        lines.push('## Quiz di comprensione');
        lines.push(`**Domanda:** ${dailyReflection.quiz.domanda}`);
        dailyReflection.quiz.opzioni.forEach((opt, i) => {
          lines.push(`${i + 1}. ${opt}`);
        });
        lines.push('');
        lines.push(
          `**Soluzione docente:** ${dailyReflection.quiz.rispostaCorretta + 1}. ${dailyReflection.quiz.opzioni[dailyReflection.quiz.rispostaCorretta]} — ${dailyReflection.quiz.spiegazione}`
        );
      }
      downloadTextFile(
        `scheda-spunto-${dateKey}.md`,
        lines.join('\n'),
        'text/markdown;charset=utf-8'
      );
      setCopyFeedback('Scheda didattica (.md) scaricata');
    } else if (activeHoliday && insight) {
      lines.push(`# ${activeHoliday.name} (${activeHoliday.religion})`);
      lines.push(`*${dateFormatted} · EduReligioni*`);
      lines.push('');
      lines.push('## Significato storico e spirituale');
      lines.push(insight.significato);
      lines.push('');
      lines.push('## Pratiche e tradizioni');
      insight.pratiche.forEach((p, i) => {
        lines.push(`${i + 1}. ${p}`);
      });
      lines.push('');
      lines.push('## Collegamento interdisciplinare');
      lines.push(insight.collegamento);
      lines.push('');
      lines.push('## Spunto di riflessione per la classe');
      lines.push(`«${insight.domanda}»`);
      if (currentNote.trim()) {
        lines.push('');
        lines.push('## Appunti per la lezione');
        lines.push(currentNote.trim());
      }
      if (insight.quiz) {
        lines.push('');
        lines.push('## Verifica di comprensione');
        lines.push(`**Domanda:** ${insight.quiz.domanda}`);
        insight.quiz.opzioni.forEach((opt, i) => {
          lines.push(`${i + 1}. ${opt}`);
        });
        lines.push('');
        lines.push(
          `**Soluzione docente:** ${insight.quiz.rispostaCorretta + 1}. ${insight.quiz.opzioni[insight.quiz.rispostaCorretta]} — ${insight.quiz.spiegazione}`
        );
      }
      const slug = activeHoliday.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      downloadTextFile(
        `scheda-${slug || 'festivita'}-${dateKey}.md`,
        lines.join('\n'),
        'text/markdown;charset=utf-8'
      );
      setCopyFeedback('Scheda didattica (.md) scaricata');
    } else {
      return;
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      copyTimerRef.current = null;
    }, 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const headerColorClass = isDailyReflection
    ? 'bg-modal-header text-white'
    : RELIGION_COLORS[activeHoliday!.religion];

  const headerTitle = isDailyReflection ? 'Spunto Quotidiano' : activeHoliday!.name;
  const headerSubtitle = isDailyReflection
    ? 'Riflessione & Quiz Interreligioso'
    : `${activeHoliday!.religion} ${RELIGION_EMOJIS[activeHoliday!.religion] || ''}`;

  const themeImage =
    isDailyReflection && dailyReflection ? getThemeImage(dailyReflection.tema) : null;

  const bodyTextClass = largeText
    ? 'text-base sm:text-lg leading-relaxed'
    : 'text-sm sm:text-[15px] leading-relaxed max-w-prose';
  const promptTextClass = largeText
    ? 'text-lg sm:text-xl leading-relaxed'
    : 'text-base sm:text-lg leading-relaxed';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden print-modal-root"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 bg-[var(--overlay-bg)] backdrop-blur-sm print-hide"
        onClick={onClose}
      />

      {/* Modal Window */}
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          'relative w-full bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-hairline print-modal-card transition-[max-width] duration-200 focus:outline-none',
          largeText ? 'max-w-4xl' : 'max-w-2xl'
        )}
      >
        {/* Header */}
        <div
          className={cn(
            'shrink-0 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-start justify-between gap-4 relative transition-colors duration-200 print-modal-header',
            headerColorClass
          )}
        >
          <div className="min-w-0">
            <div className="text-xs font-medium tracking-wide text-white/85 mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              {isDailyReflection ? (
                <Sun className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <CalendarIcon className="w-4 h-4 shrink-0" />
              )}
              <span>{headerSubtitle}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize tabular-nums">
                {format(date, 'EEEE d MMMM yyyy', { locale: it })}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              {headerTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start print-hide">
            <button
              type="button"
              onClick={() => setLargeText((prev) => !prev)}
              aria-pressed={largeText}
              className={cn(
                'p-2 sm:p-2.5 rounded-lg transition-colors text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                largeText ? 'bg-white/30' : 'bg-white/15 hover:bg-white/25'
              )}
              title={largeText ? 'Riduci dimensione testo' : 'Testo grande per LIM / proiezione'}
              aria-label="Attiva testo grande per lavagna interattiva"
            >
              {largeText ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleDownloadHandout}
              disabled={loading || (!insight && !dailyReflection)}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 disabled:opacity-40 rounded-lg transition-colors text-white cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Scarica scheda didattica completa (.md)"
              aria-label="Scarica scheda didattica completa in formato Markdown"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Stampa scheda didattica"
              aria-label="Stampa scheda didattica"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopyDirectLink}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Copia link diretto a questa data"
              aria-label="Copia link diretto a questa data"
            >
              <Link2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Copia spunto per la classe"
              aria-label="Copia spunto per la classe"
            >
              {copyFeedback ? (
                <Check className="w-4 h-4 text-emerald-300" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              title="Chiudi (Esc)"
              aria-label="Chiudi finestra"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {copyFeedback && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute bottom-2 right-6 px-3 py-1 bg-black/85 text-white text-xs font-medium rounded-lg shadow-lg print-hide"
            >
              {copyFeedback}
            </motion.div>
          )}
        </div>

        {/* Sub-bar: Day Navigation & Source status */}
        <div className="shrink-0 px-6 py-2.5 bg-surface-subtle border-b border-hairline flex items-center justify-between text-xs print-hide gap-2">
          <button
            type="button"
            onClick={() => onNavigateDay(-1)}
            disabled={loading || !canGoPrev}
            className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            title="Giorno precedente (Freccia sinistra)"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Giorno precedente</span>
          </button>

          {!loading && contentSource === 'curated' && (
            <button
              type="button"
              onClick={triggerRefresh}
              className="inline-flex items-center gap-1.5 text-ink-muted hover:text-accent transition-colors cursor-pointer truncate"
              title="Scheda integrata offline — clicca per richiedere una nuova elaborazione"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Scheda integrata · Aggiorna</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigateDay(1)}
            disabled={loading || !canGoNext}
            className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            title="Giorno successivo (Freccia destra)"
          >
            <span>Giorno successivo</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Multiple holidays tabs navigation */}
        {!isDailyReflection && holidays.length > 1 && (
          <div className="shrink-0 bg-surface-subtle px-6 pt-3 flex flex-wrap gap-2 border-b border-hairline print-hide">
            {holidays.map((h, idx) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleTabChange(idx)}
                className={cn(
                  'px-4 py-2 rounded-t-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-2 cursor-pointer',
                  safeIndex === idx
                    ? 'bg-canvas text-ink border-t border-x border-hairline'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <span>{RELIGION_EMOJIS[h.religion]}</span>
                <span>{h.name}</span>
                <span className="text-xs opacity-70">({h.religion})</span>
              </button>
            ))}
          </div>
        )}

        {/* Reading Depth Progress Hairline */}
        <div
          className="h-[2px] w-full bg-surface-muted overflow-hidden shrink-0 print-hide"
          aria-hidden="true"
        >
          <div
            className="h-full w-full bg-accent-solid origin-left transition-transform duration-100"
            style={{ transform: `scaleX(${readingProgress})` }}
          />
        </div>

        {/* Content Scroll Container */}
        <div
          ref={scrollRef}
          onScroll={handleScrollProgress}
          className="p-6 sm:p-8 overflow-y-auto flex-1 min-h-0 bg-canvas text-ink print-modal-scroll"
        >
          {loading && (
            <div className="space-y-5" role="status" aria-live="polite" aria-label="Preparazione scheda didattica in corso">
              <div className="bg-surface p-6 rounded-xl border border-hairline space-y-3.5">
                <div className="skeleton-line h-4 w-48" />
                <div className="skeleton-line h-3.5 w-full" />
                <div className="skeleton-line h-3.5 w-11/12" />
                <div className="skeleton-line h-3.5 w-4/5" />
                <div className="pt-2 space-y-2.5">
                  <div className="skeleton-line h-3.5 w-full" />
                  <div className="skeleton-line h-3.5 w-5/6" />
                </div>
              </div>
              <div className="bg-surface p-6 rounded-xl border border-hairline space-y-3">
                <div className="skeleton-line h-4 w-40" />
                <div className="skeleton-line h-3.5 w-full" />
                <div className="skeleton-line h-3.5 w-3/4" />
              </div>
              <p className="text-center text-xs text-ink-muted">
                Preparazione scheda didattica e verifica interattiva...
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-danger-soft text-danger-ink rounded-xl border border-danger-border text-sm flex items-center justify-between gap-4">
              <span>{error}</span>
              <button
                type="button"
                onClick={triggerRefresh}
                className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 cursor-pointer shrink-0"
              >
                Riprova
              </button>
            </div>
          )}

          {/* Daily Reflection View */}
          {isDailyReflection && dailyReflection && !loading && (
            <div className="space-y-7">
              {/* Verified Local Thematic Artwork with Resilient Fallback */}
              {themeImage && (
                <div className="w-full h-48 sm:h-60 rounded-xl overflow-hidden relative border border-hairline bg-[#141720]">
                  {!imgError ? (
                    <img
                      src={themeImage.src}
                      alt={themeImage.alt}
                      width={1200}
                      height={670}
                      decoding="async"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center opacity-20">
                      <Sun className="w-16 h-16 text-amber-300" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end p-5">
                    <div className="text-white">
                      <p className="text-xs font-medium text-amber-200 mb-0.5">Tema del giorno</p>
                      <p className="font-display text-lg sm:text-xl font-semibold capitalize">
                        {dailyReflection.tema}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Reflection Text */}
              <section
                className={cn(
                  'bg-surface p-6 rounded-xl border border-hairline text-ink-secondary space-y-4',
                  bodyTextClass
                )}
              >
                {dailyReflection.riflessione
                  .split('\n')
                  .filter((p) => p.trim() !== '')
                  .map((paragraph, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === 0
                          ? 'first-letter:font-display first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-0.5 first-letter:leading-[0.9] first-letter:text-accent'
                          : undefined
                      }
                    >
                      {paragraph}
                    </p>
                  ))}
              </section>

              {/* Museum Editorial Pull Quote */}
              <section className="py-7 px-2 sm:px-4 border-y border-hairline">
                <blockquote className="space-y-4">
                  <p
                    className={cn(
                      'font-display font-normal text-ink italic leading-relaxed',
                      largeText ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                    )}
                  >
                    «{dailyReflection.citazione.testo}»
                  </p>
                  <footer className="text-xs sm:text-sm text-ink-muted flex flex-wrap items-center gap-2">
                    <span aria-hidden="true">—</span>
                    <strong className="text-ink font-semibold">
                      {dailyReflection.citazione.autore}
                    </strong>
                    <span aria-hidden="true">·</span>
                    <span>{dailyReflection.citazione.tradizione}</span>
                  </footer>
                </blockquote>
              </section>

              {/* Classroom Reflection Prompt */}
              <section className="bg-accent-soft p-6 rounded-xl border border-accent-border">
                <div className="flex items-center gap-2 text-accent font-semibold text-sm mb-2">
                  <MessageCircleQuestion className="w-4 h-4" />
                  <h3>Spunto di discussione per la classe</h3>
                </div>
                <p className={cn('text-ink font-display font-medium', promptTextClass)}>
                  «{dailyReflection.domanda}»
                </p>
              </section>

              {/* Teacher Lesson Notes */}
              <TeacherNotesSection
                dateKey={dateKey}
                note={currentNote}
                isOpen={notesOpen}
                onToggle={() => setNotesOpen((prev) => !prev)}
                onChange={(val) => saveNote(dateKey, val)}
              />

              {/* Daily Quiz */}
              {dailyReflection.quiz && (
                <QuizSection
                  title="Quiz del giorno"
                  quiz={dailyReflection.quiz}
                  selectedOption={selectedOption}
                  showResult={showResult}
                  largeText={largeText}
                  onSelectOption={setSelectedOption}
                  onSubmit={handleQuizSubmit}
                  onRetry={handleRetryQuiz}
                />
              )}
            </div>
          )}

          {/* Holiday Insight View */}
          {!isDailyReflection && insight && !loading && (
            <div className="space-y-6">
              {/* Historical and Spiritual Significance */}
              <section className="bg-surface p-6 rounded-xl border border-hairline">
                <div className="flex items-center justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-2 text-accent font-semibold">
                    <BookOpen className="w-4 h-4" />
                    <h3 className="text-base font-display">Significato storico e spirituale</h3>
                  </div>

                  {onOpenAtlas && activeHoliday && (
                    <button
                      type="button"
                      onClick={() => onOpenAtlas(activeHoliday.religion)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline underline-offset-4 cursor-pointer whitespace-nowrap print-hide"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Scheda {activeHoliday.religion}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className={cn('text-ink-secondary space-y-3.5', bodyTextClass)}>
                  {insight.significato
                    .split('\n')
                    .filter((p) => p.trim() !== '')
                    .map((paragraph, idx) => (
                      <p
                        key={idx}
                        className={
                          idx === 0
                            ? 'first-letter:font-display first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-0.5 first-letter:leading-[0.9] first-letter:text-accent'
                            : undefined
                        }
                      >
                        {paragraph}
                      </p>
                    ))}
                </div>
              </section>

              {/* Practices and Traditions */}
              <section className="bg-surface p-6 rounded-xl border border-hairline">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold mb-3.5">
                  <Sparkles className="w-4 h-4" />
                  <h3 className="text-base font-display">Pratiche e tradizioni</h3>
                </div>
                <ul className="space-y-3">
                  {insight.pratiche.map((pratica, idx) => (
                    <li
                      key={idx}
                      className={cn('flex items-start gap-3 text-ink-secondary', bodyTextClass)}
                    >
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold text-xs mt-1.5 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{pratica}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Multi-Year Observance Timeline (2026–2035) */}
              {multiYearDates.length > 1 && (
                <section className="bg-surface p-5 sm:p-6 rounded-xl border border-hairline space-y-3.5 print-hide">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-accent font-semibold">
                      <History className="w-4 h-4 shrink-0" />
                      <h3 className="text-base font-display">
                        Spostamento nel decennio ({MIN_CALENDAR_YEAR}–{MAX_CALENDAR_YEAR})
                      </h3>
                    </div>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {multiYearDates.length} ricorrenze
                    </span>
                  </div>

                  {calendarSystemNote && (
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      {calendarSystemNote}
                    </p>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {multiYearDates.map((occ) => {
                      const isCurrent = occ.holiday.date === dateKey && occ.year === currentYear;
                      return (
                        <button
                          key={occ.holiday.id}
                          type="button"
                          onClick={() => onJumpToDate?.(occ.dateObj, occ.holiday)}
                          disabled={!onJumpToDate || isCurrent}
                          aria-current={isCurrent ? 'date' : undefined}
                          className={cn(
                            'px-3 py-2 rounded-lg border text-left transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                            isCurrent
                              ? 'bg-accent-soft border-accent-border text-accent font-semibold cursor-default'
                              : 'bg-surface-subtle border-hairline hover:border-accent hover:bg-surface-hover text-ink cursor-pointer'
                          )}
                          title={
                            isCurrent
                              ? `Anno attualmente aperto (${occ.year})`
                              : `Apri ${occ.holiday.name} nel ${occ.year}`
                          }
                        >
                          <div className="text-[11px] font-semibold text-ink-muted">{occ.year}</div>
                          <div className="text-xs font-bold capitalize mt-0.5">
                            {format(occ.dateObj, 'd MMM', { locale: it })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Interdisciplinary Connections */}
              <section className="bg-ochre-soft p-6 rounded-xl border border-ochre-border">
                <div className="flex items-center gap-2 text-ochre font-semibold mb-3">
                  <LinkIcon className="w-4 h-4" />
                  <h3 className="text-base font-display">Collegamento interdisciplinare</h3>
                </div>
                <div className={cn('text-ink space-y-3', bodyTextClass)}>
                  {insight.collegamento
                    .split('\n')
                    .filter((p) => p.trim() !== '')
                    .map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                </div>
              </section>

              {/* Reflection Question */}
              <section className="bg-accent-soft p-6 rounded-xl border border-accent-border">
                <div className="flex items-center gap-2 text-accent font-semibold text-sm mb-2">
                  <MessageCircleQuestion className="w-4 h-4" />
                  <h3>Spunto di riflessione per la classe</h3>
                </div>
                <p className={cn('text-ink font-display font-medium', promptTextClass)}>
                  «{insight.domanda}»
                </p>
              </section>

              {/* Teacher Lesson Notes */}
              <TeacherNotesSection
                dateKey={dateKey}
                note={currentNote}
                isOpen={notesOpen}
                onToggle={() => setNotesOpen((prev) => !prev)}
                onChange={(val) => saveNote(dateKey, val)}
              />

              {/* Quiz Section */}
              {insight.quiz && (
                <QuizSection
                  title="Verifica di comprensione"
                  quiz={insight.quiz}
                  selectedOption={selectedOption}
                  showResult={showResult}
                  largeText={largeText}
                  onSelectOption={setSelectedOption}
                  onSubmit={handleQuizSubmit}
                  onRetry={handleRetryQuiz}
                />
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

interface TeacherNotesSectionProps {
  dateKey: string;
  note: string;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}

function TeacherNotesSection({
  dateKey,
  note,
  isOpen,
  onToggle,
  onChange,
}: TeacherNotesSectionProps) {
  const hasContent = note.trim().length > 0;

  return (
    <section
      className={cn(
        'bg-surface p-5 rounded-xl border border-hairline',
        !hasContent && 'print-hide'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:text-accent transition-colors cursor-pointer print-hide"
        >
          <NotebookPen className="w-4 h-4 text-ochre" />
          <span>Appunti per la lezione</span>
          {hasContent && <span className="text-xs font-medium text-ochre">· Salvato</span>}
        </button>

        {isOpen && (
          <span className="text-[11px] text-ink-muted print-hide">Salvataggio automatico</span>
        )}
      </div>

      {/* Print-only clean heading & note rendering */}
      {hasContent && (
        <div className="hidden print:block mt-1">
          <h3 className="text-sm font-bold text-stone-900 mb-1">Appunti per la lezione</h3>
          <p className="text-sm text-stone-800 whitespace-pre-wrap">{note}</p>
        </div>
      )}

      {isOpen && (
        <div className="mt-3 print-hide">
          <label htmlFor={`notes-${dateKey}`} className="sr-only">
            Appunti per la lezione del {dateKey}
          </label>
          <textarea
            id={`notes-${dateKey}`}
            value={note}
            onChange={(e) => onChange(e.target.value)}
            rows={3}
            placeholder="Annota collegamenti con il programma, classe assegnata o domande extra per la discussione..."
            className="w-full p-3 rounded-lg bg-canvas border border-hairline text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent resize-y"
          />
        </div>
      )}
    </section>
  );
}

interface QuizSectionProps {
  title: string;
  quiz: {
    domanda: string;
    opzioni: string[];
    rispostaCorretta: number;
    spiegazione: string;
  };
  selectedOption: number | null;
  showResult: boolean;
  largeText: boolean;
  onSelectOption: (idx: number) => void;
  onSubmit: () => void;
  onRetry: () => void;
}

function QuizSection({
  title,
  quiz,
  selectedOption,
  showResult,
  largeText,
  onSelectOption,
  onSubmit,
  onRetry,
}: QuizSectionProps) {
  const isUserCorrect = selectedOption === quiz.rispostaCorretta;

  return (
    <section className="bg-surface p-6 rounded-xl border border-hairline print-hide">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-accent-soft text-accent shrink-0 mt-0.5">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-display font-bold text-ink">{title}</h3>
            <p className={cn('text-ink-secondary mt-1', largeText ? 'text-base sm:text-lg' : 'text-sm')}>
              {quiz.domanda}
            </p>
          </div>
        </div>

        {showResult && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface-muted text-ink hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Riprova</span>
          </button>
        )}
      </div>

      <div className="space-y-2.5 mb-5">
        {quiz.opzioni.map((opzione, idx) => {
          const isSelected = selectedOption === idx;
          const isCorrect = idx === quiz.rispostaCorretta;

          let optionClass =
            'border-hairline hover:border-accent hover:bg-accent-soft text-ink bg-surface';

          if (showResult) {
            if (isCorrect) {
              optionClass =
                'border-success-border bg-success-soft text-success-ink font-medium';
            } else if (isSelected && !isCorrect) {
              optionClass =
                'border-danger-border bg-danger-soft text-danger-ink font-medium';
            } else {
              optionClass = 'border-hairline opacity-45 text-ink-muted';
            }
          } else if (isSelected) {
            optionClass = 'border-accent bg-accent-soft text-accent';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => !showResult && onSelectOption(idx)}
              disabled={showResult}
              className={cn(
                'w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between font-medium cursor-pointer disabled:cursor-default',
                largeText ? 'text-base' : 'text-sm',
                optionClass
              )}
            >
              <span>{opzione}</span>
              {showResult && isCorrect && (
                <CheckCircle2 className="w-5 h-5 text-success-ink shrink-0 ml-2" />
              )}
              {showResult && isSelected && !isCorrect && (
                <XCircle className="w-5 h-5 text-danger-ink shrink-0 ml-2" />
              )}
            </button>
          );
        })}
      </div>

      {!showResult ? (
        <button
          type="button"
          onClick={onSubmit}
          disabled={selectedOption === null}
          className="w-full py-3 px-4 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Verifica risposta
        </button>
      ) : (
        <div
          className={cn(
            'p-4 rounded-lg text-sm border',
            isUserCorrect
              ? 'bg-success-soft text-success-ink border-success-border'
              : 'bg-ochre-soft text-ink border-ochre-border'
          )}
        >
          <p className="font-semibold mb-1">
            {isUserCorrect ? 'Risposta corretta' : 'Risposta non corretta'}
          </p>
          <p className="leading-relaxed opacity-95">{quiz.spiegazione}</p>
        </div>
      )}
    </section>
  );
}
