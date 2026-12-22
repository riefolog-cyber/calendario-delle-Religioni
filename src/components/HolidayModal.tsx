import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  X,
  BookOpen,
  Sparkles,
  Link as LinkIcon,
  MessageCircleQuestion,
  Loader2,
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
} from 'lucide-react';
import { Holiday, RELIGION_COLORS, RELIGION_EMOJIS } from '../data/holidays';
import {
  getHolidayInsight,
  HolidayInsight,
  getDailyReflection,
  DailyReflection,
} from '../services/gemini';
import { getThemeImage } from '../assets/reflectionImages';
import { useProgress } from '../context/ProgressContext';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface HolidayModalProps {
  date: Date;
  holidays: Holiday[];
  onClose: () => void;
  onNavigateDay: (offset: number) => void;
}

export function HolidayModal({ date, holidays, onClose, onNavigateDay }: HolidayModalProps) {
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
  const { markExplored, recordQuizAttempt, getNote, saveNote } = useProgress();

  const dateKey = format(date, 'yyyy-MM-dd');
  const canGoPrev = dateKey > '2026-01-01';
  const canGoNext = dateKey < '2026-12-31';

  const isDailyReflection = holidays.length === 0;
  const safeIndex = activeIndex < holidays.length ? activeIndex : 0;
  const activeHoliday = isDailyReflection ? null : holidays[safeIndex];
  const currentNote = getNote(dateKey);
  const currentRequestKey = isDailyReflection
    ? `daily:${dateKey}`
    : `holiday:${activeHoliday?.id || ''}`;
  const forceRefresh = refreshState !== null && refreshState.key === currentRequestKey;
  const refreshNonce = forceRefresh ? refreshState.nonce : 0;

  // Reset active tab and scroll position when date changes
  useEffect(() => {
    setActiveIndex(0);
    setImgError(false);
    setReadingProgress(0);
    setNotesOpen(getNote(dateKey).trim().length > 0);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [dateKey, getNote]);

  // Lock body scroll while modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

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
          const dateStr = format(date, 'd MMMM yyyy', { locale: it });
          const res = await getDailyReflection(dateStr, forceRefresh);
          if (!cancelled) {
            setDailyReflection(res.data);
            setContentSource(res.source);
            markExplored(dateKey);
          }
        } else if (activeHoliday) {
          const res = await getHolidayInsight(
            activeHoliday.name,
            activeHoliday.religion,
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
  }, [activeHoliday, date, dateKey, isDailyReflection, markExplored, forceRefresh, refreshNonce]);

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
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(feedbackMessage);
      setTimeout(() => setCopyFeedback(null), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopyFeedback(feedbackMessage);
        setTimeout(() => setCopyFeedback(null), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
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

  const handlePrint = () => {
    window.print();
  };

  const headerColorClass = isDailyReflection
    ? 'bg-stone-900 dark:bg-[#141210] text-white'
    : RELIGION_COLORS[activeHoliday!.religion];

  const headerTitle = isDailyReflection ? 'Spunto Quotidiano' : activeHoliday!.name;
  const headerSubtitle = isDailyReflection
    ? 'Riflessione & Quiz Interreligioso'
    : `${activeHoliday!.religion} ${RELIGION_EMOJIS[activeHoliday!.religion] || ''}`;

  const themeImage =
    isDailyReflection && dailyReflection ? getThemeImage(dailyReflection.tema) : null;

  const bodyTextClass = largeText
    ? 'text-base sm:text-lg leading-relaxed dark:tracking-[0.01em]'
    : 'text-sm sm:text-[15px] leading-relaxed max-w-prose dark:tracking-[0.01em]';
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
        className="absolute inset-0 bg-stone-950/65 dark:bg-black/80 backdrop-blur-sm print-hide"
        onClick={onClose}
      />

      {/* Modal Window */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          'relative w-full bg-white dark:bg-[#1A1815] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-stone-200/90 dark:border-stone-800 print-modal-card transition-[max-width] duration-200',
          largeText ? 'max-w-4xl' : 'max-w-2xl'
        )}
      >
        {/* Header */}
        <div
          className={cn(
            'shrink-0 p-6 sm:p-7 flex items-start justify-between gap-4 relative transition-colors duration-200 print-modal-header',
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

          <div className="flex items-center gap-1.5 shrink-0 print-hide">
            <button
              type="button"
              onClick={() => setLargeText((prev) => !prev)}
              aria-pressed={largeText}
              className={cn(
                'p-2.5 rounded-full transition-colors text-white cursor-pointer',
                largeText ? 'bg-white/30' : 'bg-white/15 hover:bg-white/25'
              )}
              title={largeText ? 'Riduci dimensione testo' : 'Testo grande per LIM / proiezione'}
              aria-label="Attiva testo grande per lavagna interattiva"
            >
              {largeText ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer"
              title="Stampa scheda didattica"
              aria-label="Stampa scheda didattica"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopyDirectLink}
              className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer"
              title="Copia link diretto a questa data"
              aria-label="Copia link diretto a questa data"
            >
              <Link2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer"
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
              className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer"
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
              className="absolute bottom-2 right-6 px-3 py-1 bg-stone-950/90 text-white text-xs font-medium rounded-lg shadow-lg print-hide"
            >
              {copyFeedback}
            </motion.div>
          )}
        </div>

        {/* Sub-bar: Day Navigation & Source status */}
        <div className="shrink-0 px-6 py-2.5 bg-stone-100/90 dark:bg-[#141210] border-b border-stone-200/90 dark:border-stone-800 flex items-center justify-between text-xs print-hide gap-2">
          <button
            type="button"
            onClick={() => onNavigateDay(-1)}
            disabled={loading || !canGoPrev}
            className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-[#1D3B8B] dark:hover:text-blue-400 font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            title="Giorno precedente (Freccia sinistra)"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Giorno precedente</span>
          </button>

          {!loading && contentSource === 'curated' && (
            <button
              type="button"
              onClick={triggerRefresh}
              className="inline-flex items-center gap-1.5 text-stone-500 dark:text-stone-400 hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer truncate"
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
            className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-[#1D3B8B] dark:hover:text-blue-400 font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            title="Giorno successivo (Freccia destra)"
          >
            <span>Giorno successivo</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Multiple holidays tabs navigation */}
        {!isDailyReflection && holidays.length > 1 && (
          <div className="shrink-0 bg-stone-100/80 dark:bg-[#141210] px-6 pt-3 flex flex-wrap gap-2 border-b border-stone-200/90 dark:border-stone-800 print-hide">
            {holidays.map((h, idx) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleTabChange(idx)}
                className={cn(
                  'px-4 py-2 rounded-t-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-2 cursor-pointer',
                  safeIndex === idx
                    ? 'bg-[#F9F7F2] dark:bg-[#11100E] text-stone-900 dark:text-stone-100 border-t border-x border-stone-200/90 dark:border-stone-800'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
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
          className="h-[2px] w-full bg-stone-200/70 dark:bg-stone-800/80 overflow-hidden shrink-0 print-hide"
          aria-hidden="true"
        >
          <div
            className="h-full w-full bg-[#1D3B8B] dark:bg-blue-400 origin-left transition-transform duration-100"
            style={{ transform: `scaleX(${readingProgress})` }}
          />
        </div>

        {/* Content Scroll Container */}
        <div
          ref={scrollRef}
          onScroll={handleScrollProgress}
          className="p-6 sm:p-8 overflow-y-auto flex-1 min-h-0 bg-[#F9F7F2] dark:bg-[#11100E] text-stone-900 dark:text-stone-100 print-modal-scroll"
        >
          {loading && (
            <div className="flex flex-col items-center justify-center py-16 text-stone-500 dark:text-stone-400">
              <Loader2 className="w-8 h-8 animate-spin mb-4 text-[#1D3B8B] dark:text-blue-400" />
              <p className="font-medium text-sm text-stone-700 dark:text-stone-300">
                Preparazione scheda didattica...
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-500 mt-1">
                Approfondimenti storici e verifica interattiva
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-900/60 text-sm flex items-center justify-between gap-4">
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
            <div className="space-y-8">
              {/* Verified Local Thematic Artwork with Resilient Fallback */}
              {themeImage && (
                <div className="w-full h-48 sm:h-60 rounded-2xl overflow-hidden relative border border-stone-200/90 dark:border-stone-800 bg-gradient-to-br from-stone-800 via-stone-900 to-stone-950">
                  {!imgError ? (
                    <img
                      src={themeImage.src}
                      alt={themeImage.alt}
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
                  'bg-white dark:bg-[#1A1815] p-6 rounded-2xl border border-stone-200/90 dark:border-stone-800 text-stone-700 dark:text-stone-300 space-y-4',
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
                          ? 'first-letter:font-display first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-0.5 first-letter:leading-[0.9] first-letter:text-[#1D3B8B] dark:first-letter:text-blue-400'
                          : undefined
                      }
                    >
                      {paragraph}
                    </p>
                  ))}
              </section>

              {/* Museum Editorial Pull Quote */}
              <section className="py-7 px-2 sm:px-4 border-y border-stone-200 dark:border-stone-800">
                <blockquote className="space-y-4">
                  <p
                    className={cn(
                      'font-display font-normal text-stone-900 dark:text-stone-100 italic leading-relaxed',
                      largeText ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                    )}
                  >
                    «{dailyReflection.citazione.testo}»
                  </p>
                  <footer className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 flex flex-wrap items-center gap-2">
                    <span aria-hidden="true">—</span>
                    <strong className="text-stone-900 dark:text-stone-100 font-semibold">
                      {dailyReflection.citazione.autore}
                    </strong>
                    <span aria-hidden="true">·</span>
                    <span>{dailyReflection.citazione.tradizione}</span>
                  </footer>
                </blockquote>
              </section>

              {/* Classroom Reflection Prompt */}
              <section className="bg-[#EFF3FA] dark:bg-blue-950/30 p-6 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
                <div className="flex items-center gap-2 text-[#1D3B8B] dark:text-blue-300 font-semibold text-sm mb-2">
                  <MessageCircleQuestion className="w-4 h-4" />
                  <h3>Spunto di discussione per la classe</h3>
                </div>
                <p
                  className={cn(
                    'text-stone-900 dark:text-stone-100 font-display font-medium',
                    promptTextClass
                  )}
                >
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
              <section className="bg-white dark:bg-[#1A1815] p-6 rounded-2xl border border-stone-200/90 dark:border-stone-800">
                <div className="flex items-center gap-2 text-[#1D3B8B] dark:text-blue-400 font-semibold mb-3.5">
                  <BookOpen className="w-4 h-4" />
                  <h3 className="text-base font-display">Significato storico e spirituale</h3>
                </div>
                <div
                  className={cn(
                    'text-stone-700 dark:text-stone-300 space-y-3.5',
                    bodyTextClass
                  )}
                >
                  {insight.significato
                    .split('\n')
                    .filter((p) => p.trim() !== '')
                    .map((paragraph, idx) => (
                      <p
                        key={idx}
                        className={
                          idx === 0
                            ? 'first-letter:font-display first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-0.5 first-letter:leading-[0.9] first-letter:text-[#1D3B8B] dark:first-letter:text-blue-400'
                            : undefined
                        }
                      >
                        {paragraph}
                      </p>
                    ))}
                </div>
              </section>

              {/* Practices and Traditions */}
              <section className="bg-white dark:bg-[#1A1815] p-6 rounded-2xl border border-stone-200/90 dark:border-stone-800">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400 font-semibold mb-3.5">
                  <Sparkles className="w-4 h-4" />
                  <h3 className="text-base font-display">Pratiche e tradizioni</h3>
                </div>
                <ul className="space-y-3">
                  {insight.pratiche.map((pratica, idx) => (
                    <li
                      key={idx}
                      className={cn(
                        'flex items-start gap-3 text-stone-700 dark:text-stone-300',
                        bodyTextClass
                      )}
                    >
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold text-xs mt-1.5 tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{pratica}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Interdisciplinary Connections */}
              <section className="bg-amber-50/70 dark:bg-amber-950/20 p-6 rounded-2xl border border-amber-200/80 dark:border-amber-900/40">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-semibold mb-3">
                  <LinkIcon className="w-4 h-4" />
                  <h3 className="text-base font-display">Collegamento interdisciplinare</h3>
                </div>
                <div
                  className={cn(
                    'text-stone-800 dark:text-stone-200 space-y-3',
                    bodyTextClass
                  )}
                >
                  {insight.collegamento
                    .split('\n')
                    .filter((p) => p.trim() !== '')
                    .map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                </div>
              </section>

              {/* Reflection Question */}
              <section className="bg-[#EFF3FA] dark:bg-blue-950/30 p-6 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
                <div className="flex items-center gap-2 text-[#1D3B8B] dark:text-blue-300 font-semibold text-sm mb-2">
                  <MessageCircleQuestion className="w-4 h-4" />
                  <h3>Spunto di riflessione per la classe</h3>
                </div>
                <p
                  className={cn(
                    'text-stone-900 dark:text-stone-100 font-display font-medium',
                    promptTextClass
                  )}
                >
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
        'bg-white dark:bg-[#1A1815] p-5 rounded-2xl border border-stone-200/90 dark:border-stone-800',
        !hasContent && 'print-hide'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-800 dark:text-stone-200 hover:text-[#1D3B8B] dark:hover:text-blue-400 transition-colors cursor-pointer print-hide"
        >
          <NotebookPen className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <span>Appunti per la lezione</span>
          {hasContent && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              · Salvato
            </span>
          )}
        </button>

        {isOpen && (
          <span className="text-[11px] text-stone-500 dark:text-stone-400 print-hide">
            Salvataggio automatico
          </span>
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
            className="w-full p-3 rounded-xl bg-[#F9F7F2] dark:bg-[#11100E] border border-stone-200 dark:border-stone-800 text-sm text-stone-800 dark:text-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1D3B8B] dark:focus:ring-blue-500 resize-y"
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
    <section className="bg-white dark:bg-[#1A1815] p-6 rounded-2xl border border-stone-200/90 dark:border-stone-800 print-hide">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-[#EFF3FA] dark:bg-blue-950/60 text-[#1D3B8B] dark:text-blue-400 shrink-0 mt-0.5">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-display font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h3>
            <p
              className={cn(
                'text-stone-700 dark:text-stone-300 mt-1',
                largeText ? 'text-base sm:text-lg' : 'text-sm'
              )}
            >
              {quiz.domanda}
            </p>
          </div>
        </div>

        {showResult && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors cursor-pointer shrink-0"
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
            'border-stone-200 dark:border-stone-800 hover:border-[#1D3B8B] dark:hover:border-blue-500 hover:bg-[#EFF3FA]/60 dark:hover:bg-blue-950/30 text-stone-800 dark:text-stone-200 bg-white dark:bg-[#1A1815]';

          if (showResult) {
            if (isCorrect) {
              optionClass =
                'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-medium';
            } else if (isSelected && !isCorrect) {
              optionClass =
                'border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 font-medium';
            } else {
              optionClass = 'border-stone-200 dark:border-stone-800 opacity-45';
            }
          } else if (isSelected) {
            optionClass =
              'border-[#1D3B8B] dark:border-blue-500 bg-[#EFF3FA] dark:bg-blue-950/40 text-[#1D3B8B] dark:text-blue-200';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => !showResult && onSelectOption(idx)}
              disabled={showResult}
              className={cn(
                'w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between font-medium cursor-pointer disabled:cursor-default',
                largeText ? 'text-base' : 'text-sm',
                optionClass
              )}
            >
              <span>{opzione}</span>
              {showResult && isCorrect && (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 ml-2" />
              )}
              {showResult && isSelected && !isCorrect && (
                <XCircle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 ml-2" />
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
          className="w-full py-3 px-4 bg-[#1D3B8B] hover:bg-[#162D6B] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Verifica risposta
        </button>
      ) : (
        <div
          className={cn(
            'p-4 rounded-xl text-sm border',
            isUserCorrect
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/60'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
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
