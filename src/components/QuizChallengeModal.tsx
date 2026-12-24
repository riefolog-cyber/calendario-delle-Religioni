import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Trophy,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Play,
} from 'lucide-react';
import { RELIGIONS, RELIGION_EMOJIS } from '../data/holidays';
import {
  getQuizSession,
  getTopicQuestionCount,
  CuratedQuizItem,
  QuizTopicFilter,
} from '../data/quizBank';
import { useProgress } from '../context/ProgressContext';
import { useModalBehavior } from '../lib/useModalBehavior';
import { cn } from '../lib/utils';

interface QuizChallengeModalProps {
  onClose: () => void;
}

interface SessionAnswerRecord {
  question: CuratedQuizItem;
  selectedOption: number;
  isCorrect: boolean;
}

export function QuizChallengeModal({ onClose }: QuizChallengeModalProps) {
  const [topic, setTopic] = useState<QuizTopicFilter>('Tutte');
  const [questions, setQuestions] = useState<CuratedQuizItem[]>(() => getQuizSession('Tutte', 5));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [sessionScore, setSessionScore] = useState(0);
  const [sessionHistory, setSessionHistory] = useState<SessionAnswerRecord[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);

  const { recordQuizAttempt } = useProgress();
  const dialogRef = useModalBehavior(onClose);

  const startNewRound = (chosenTopic: QuizTopicFilter) => {
    const nextQuestions = getQuizSession(chosenTopic, chosenTopic === 'Tutte' ? 5 : 10);
    setTopic(chosenTopic);
    setQuestions(nextQuestions);
    setCurrentIdx(0);
    setSelectedOption(null);
    setHasSubmitted(false);
    setSessionScore(0);
    setSessionHistory([]);
    setIsFinished(false);
    setIsReviewMode(false);
    setStarted(true);
  };

  const startMissedReviewRound = () => {
    const missed = sessionHistory.filter((item) => !item.isCorrect).map((item) => item.question);
    if (missed.length === 0) return;
    setQuestions(missed);
    setCurrentIdx(0);
    setSelectedOption(null);
    setHasSubmitted(false);
    setSessionScore(0);
    setSessionHistory([]);
    setIsFinished(false);
    setIsReviewMode(true);
    setStarted(true);
  };

  const currentQuestion = questions[currentIdx];

  const handleConfirmAnswer = useCallback(() => {
    if (selectedOption === null || !currentQuestion || hasSubmitted) return;
    const isCorrect = selectedOption === currentQuestion.rispostaCorretta;
    setHasSubmitted(true);
    if (isCorrect) {
      setSessionScore((prev) => prev + 1);
    }
    setSessionHistory((prev) => [
      ...prev,
      { question: currentQuestion, selectedOption, isCorrect },
    ]);
    recordQuizAttempt(`challenge:${currentQuestion.id}`, isCorrect);
  }, [selectedOption, currentQuestion, hasSubmitted, recordQuizAttempt]);

  const handleNextQuestion = useCallback(() => {
    if (currentIdx + 1 >= questions.length) {
      setIsFinished(true);
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
      setHasSubmitted(false);
    }
  }, [currentIdx, questions.length]);

  // Classroom keyboard shortcuts during active quiz: 1-4 select option, Enter confirms/advances
  useEffect(() => {
    if (!started || isFinished || !currentQuestion) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (!hasSubmitted && e.key >= '1' && e.key <= String(currentQuestion.opzioni.length)) {
        setSelectedOption(Number(e.key) - 1);
      } else if (e.key === 'Enter') {
        if (!hasSubmitted && selectedOption !== null) {
          e.preventDefault();
          handleConfirmAnswer();
        } else if (hasSubmitted) {
          e.preventDefault();
          handleNextQuestion();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    started,
    isFinished,
    currentQuestion,
    hasSubmitted,
    selectedOption,
    handleConfirmAnswer,
    handleNextQuestion,
  ]);

  const activeTopicCount = getTopicQuestionCount(topic);

  const scorePercent =
    questions.length > 0 ? Math.round((sessionScore / questions.length) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Sfida Quiz Interreligiosa"
    >
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 bg-[var(--overlay-bg)] backdrop-blur-sm"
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
        className="relative w-full max-w-2xl bg-surface rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-hairline focus:outline-none"
      >
        {/* Header */}
        <div className="shrink-0 p-6 sm:p-7 bg-modal-header text-white flex items-start justify-between gap-4 border-b border-white/10">
          <div>
            <div className="text-xs font-medium tracking-wide text-amber-300 mb-1.5 flex items-center gap-2">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>{isReviewMode ? 'Ripasso mirato errori' : 'Verifica per la classe'}</span>
              {started && !isFinished && currentQuestion && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-white/75">
                    Domanda {currentIdx + 1}/{questions.length}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Sfida Quiz Interreligiosa
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 sm:p-2.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors text-white cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Chiudi (Esc)"
            aria-label="Chiudi finestra"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 min-h-0 bg-canvas text-ink">
          {!started ? (
            /* Setup Screen */
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-ink mb-1">
                  Scegli l’ambito della sfida
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Metti alla prova la classe su simboli, festività e valori condivisi tra le
                  tradizioni religiose.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTopic('Tutte')}
                  className={cn(
                    'sm:col-span-2 p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between',
                    topic === 'Tutte'
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-hairline bg-surface hover:border-accent text-ink'
                  )}
                >
                  <div>
                    <div className="font-semibold text-sm">Tutte le tradizioni (Misto)</div>
                    <div className="text-xs text-ink-muted mt-0.5">
                      5 domande casuali estratte da tutto il percorso
                    </div>
                  </div>
                  <Sparkles className="w-4 h-4 text-accent shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setTopic('Dialogo Interreligioso')}
                  className={cn(
                    'sm:col-span-2 p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between text-sm',
                    topic === 'Dialogo Interreligioso'
                      ? 'border-accent bg-accent-soft font-semibold text-accent'
                      : 'border-hairline bg-surface hover:border-accent text-ink'
                  )}
                >
                  <span>🤝 Dialogo Interreligioso ed Etica Condivisa</span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {getTopicQuestionCount('Dialogo Interreligioso')} domande
                  </span>
                </button>

                {RELIGIONS.map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setTopic(rel)}
                    className={cn(
                      'p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between text-sm',
                      topic === rel
                        ? 'border-accent bg-accent-soft font-semibold text-accent'
                        : 'border-hairline bg-surface hover:border-accent text-ink'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span>{RELIGION_EMOJIS[rel]}</span>
                      <span>{rel}</span>
                    </span>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {getTopicQuestionCount(rel)} domande
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => startNewRound(topic)}
                className="w-full py-3.5 px-5 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Inizia sfida ({activeTopicCount} domande)</span>
              </button>
            </div>
          ) : isFinished ? (
            /* Results Screen + Answer Review for Classroom Discussion */
            <div className="space-y-5">
              <div className="bg-surface p-6 sm:p-8 rounded-xl border border-hairline text-center space-y-5">
                <div className="w-14 h-14 mx-auto rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                  <Trophy className="w-7 h-7" />
                </div>

                <div>
                  <p className="text-xs font-semibold text-accent mb-1">
                    Sfida completata · {topic}
                  </p>
                  <h3 className="font-display text-3xl font-bold text-ink tabular-nums">
                    {sessionScore} su {questions.length} ({scorePercent}%)
                  </h3>
                  <p className="text-sm text-ink-secondary mt-2 max-w-md mx-auto leading-relaxed">
                    {scorePercent >= 80
                      ? 'Ottima padronanza dei simboli, delle festività e del dialogo interculturale.'
                      : scorePercent >= 50
                        ? 'Buona base: esplorare le schede nel calendario aiuterà a consolidare i dettagli.'
                        : 'Un punto di partenza ideale per approfondire le tradizioni direttamente dal calendario.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-2">
                  {sessionHistory.some((h) => !h.isCorrect) && (
                    <button
                      type="button"
                      onClick={startMissedReviewRound}
                      className="flex-1 py-3 px-4 bg-ochre-soft hover:bg-ochre-border/40 text-ink border border-ochre-border rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <RotateCcw className="w-4 h-4 text-ochre" />
                      <span className="tabular-nums">
                        Ripeti errori ({sessionHistory.filter((h) => !h.isCorrect).length})
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startNewRound(topic)}
                    className="flex-1 py-3 px-4 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Nuova sfida</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsReviewMode(false);
                      setStarted(false);
                    }}
                    className="flex-1 py-3 px-4 bg-surface-muted hover:bg-surface-hover text-ink rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Cambia argomento
                  </button>
                </div>
              </div>

              {sessionHistory.length > 0 && (
                <section className="bg-surface p-5 rounded-xl border border-hairline space-y-3">
                  <h4 className="text-xs font-semibold text-ink-muted">
                    Riepilogo risposte della sessione
                  </h4>
                  <div className="divide-y divide-hairline">
                    {sessionHistory.map((item, idx) => (
                      <div key={item.question.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs sm:text-sm font-semibold text-ink">
                            <span className="text-ink-muted tabular-nums mr-1.5">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            {item.question.domanda}
                          </p>
                          {item.isCorrect ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                              aria-label="Risposta corretta"
                            />
                          ) : (
                            <XCircle
                              className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                              aria-label="Risposta errata"
                            />
                          )}
                        </div>
                        <p className="text-xs text-ink-secondary">
                          Risposta corretta:{' '}
                          <strong className="text-ink">
                            {item.question.opzioni[item.question.rispostaCorretta]}
                          </strong>
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : currentQuestion ? (
            /* Active Question Screen */
            <div className="space-y-6">
              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between text-xs text-ink-muted mb-2 tabular-nums">
                  <span>
                    {currentQuestion.religion !== 'Dialogo Interreligioso'
                      ? `${RELIGION_EMOJIS[currentQuestion.religion]} ${currentQuestion.religion}`
                      : '🤝 Dialogo Interreligioso'}
                  </span>
                  <span>
                    Punteggio: {sessionScore}/{questions.length}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full w-full bg-accent-solid origin-left transition-transform duration-300"
                    style={{
                      transform: `scaleX(${(currentIdx + (hasSubmitted ? 1 : 0)) / questions.length})`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-surface p-6 rounded-xl border border-hairline space-y-5">
                <h3 className="font-display text-lg sm:text-xl font-semibold text-ink leading-snug">
                  {currentQuestion.domanda}
                </h3>

                <div className="space-y-2.5">
                  {currentQuestion.opzioni.map((opzione, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQuestion.rispostaCorretta;

                    let optionClass =
                      'border-hairline hover:border-accent hover:bg-accent-soft text-ink bg-surface';

                    if (hasSubmitted) {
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
                        onClick={() => !hasSubmitted && setSelectedOption(idx)}
                        disabled={hasSubmitted}
                        className={cn(
                          'w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between text-sm font-medium cursor-pointer disabled:cursor-default',
                          optionClass
                        )}
                      >
                        <span className="flex items-baseline gap-2.5">
                          <span className="text-xs font-semibold text-ink-muted tabular-nums shrink-0">
                            {idx + 1}.
                          </span>
                          <span>{opzione}</span>
                        </span>
                        {hasSubmitted && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-success-ink shrink-0 ml-2" />
                        )}
                        {hasSubmitted && isSelected && !isCorrect && (
                          <XCircle className="w-5 h-5 text-danger-ink shrink-0 ml-2" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {!hasSubmitted ? (
                  <button
                    type="button"
                    onClick={handleConfirmAnswer}
                    disabled={selectedOption === null}
                    className="w-full py-3 px-4 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Conferma risposta
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div
                      className={cn(
                        'p-4 rounded-lg text-sm border',
                        selectedOption === currentQuestion.rispostaCorretta
                          ? 'bg-success-soft text-success-ink border-success-border'
                          : 'bg-ochre-soft text-ink border-ochre-border'
                      )}
                    >
                      <p className="font-semibold mb-1">
                        {selectedOption === currentQuestion.rispostaCorretta
                          ? 'Risposta corretta'
                          : 'Risposta non corretta'}
                      </p>
                      <p className="leading-relaxed opacity-95">{currentQuestion.spiegazione}</p>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="w-full py-3 px-4 bg-accent-solid hover:bg-accent-solid-hover text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <span>
                        {currentIdx + 1 >= questions.length
                          ? 'Vedi risultato finale'
                          : 'Prossima domanda'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <p className="hidden sm:block text-[11px] text-ink-muted text-center">
                  Scorciatoie tastiera: tasti <kbd className="font-semibold text-ink-secondary">1–4</kbd> per scegliere ·{' '}
                  <kbd className="font-semibold text-ink-secondary">Invio</kbd> per confermare o proseguire
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
