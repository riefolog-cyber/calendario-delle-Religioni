import React, { useState, useEffect } from 'react';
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
import { RELIGIONS, RELIGION_EMOJIS, Religion } from '../data/holidays';
import { getQuizSession, CuratedQuizItem } from '../data/quizBank';
import { useProgress } from '../context/ProgressContext';
import { cn } from '../lib/utils';

interface QuizChallengeModalProps {
  onClose: () => void;
}

type TopicFilter = Religion | 'Tutte' | 'Dialogo Interreligioso';

function buildSession(filter: TopicFilter): CuratedQuizItem[] {
  if (filter === 'Tutte') {
    return getQuizSession('Tutte', 5);
  }
  if (filter === 'Dialogo Interreligioso') {
    // getQuizSession accepts Religion | 'Tutte'; filter directly for Dialogue
    return getQuizSession('Tutte', 20).filter((q) => q.religion === 'Dialogo Interreligioso');
  }
  return getQuizSession(filter, 5);
}

export function QuizChallengeModal({ onClose }: QuizChallengeModalProps) {
  const [topic, setTopic] = useState<TopicFilter>('Tutte');
  const [questions, setQuestions] = useState<CuratedQuizItem[]>(() => buildSession('Tutte'));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [sessionScore, setSessionScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [started, setStarted] = useState(false);

  const { recordQuizAttempt } = useProgress();

  // Lock body scroll
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const startNewRound = (chosenTopic: TopicFilter) => {
    const nextQuestions = buildSession(chosenTopic);
    setTopic(chosenTopic);
    setQuestions(nextQuestions);
    setCurrentIdx(0);
    setSelectedOption(null);
    setHasSubmitted(false);
    setSessionScore(0);
    setIsFinished(false);
    setStarted(true);
  };

  const currentQuestion = questions[currentIdx];

  const handleConfirmAnswer = () => {
    if (selectedOption === null || !currentQuestion || hasSubmitted) return;
    const isCorrect = selectedOption === currentQuestion.rispostaCorretta;
    setHasSubmitted(true);
    if (isCorrect) {
      setSessionScore((prev) => prev + 1);
    }
    recordQuizAttempt(`challenge:${currentQuestion.id}`, isCorrect);
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 >= questions.length) {
      setIsFinished(true);
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
      setHasSubmitted(false);
    }
  };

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
        className="absolute inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Window */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200 dark:border-slate-800"
      >
        {/* Header */}
        <div className="p-6 sm:p-7 bg-slate-900 dark:bg-slate-800 text-white flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold tracking-wide text-indigo-300 mb-1.5 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>Verifica per la classe</span>
              {started && !isFinished && currentQuestion && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-300">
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
            className="p-2.5 bg-white/15 hover:bg-white/25 rounded-full transition-colors text-white cursor-pointer shrink-0"
            title="Chiudi (Esc)"
            aria-label="Chiudi finestra"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100">
          {!started ? (
            /* Setup Screen */
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                  Scegli l’ambito della sfida
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Metti alla prova la classe su simboli, festività e valori condivisi tra le
                  tradizioni religiose.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTopic('Tutte')}
                  className={cn(
                    'sm:col-span-2 p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between',
                    topic === 'Tutte'
                      ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
                  )}
                >
                  <div>
                    <div className="font-semibold text-sm">Tutte le tradizioni (Misto)</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      5 domande casuali estratte da tutto il percorso
                    </div>
                  </div>
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setTopic('Dialogo Interreligioso')}
                  className={cn(
                    'sm:col-span-2 p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between text-sm',
                    topic === 'Dialogo Interreligioso'
                      ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
                  )}
                >
                  <span>🤝 Dialogo Interreligioso ed Etica Condivisa</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    2 domande
                  </span>
                </button>

                {RELIGIONS.map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setTopic(rel)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between text-sm',
                      topic === rel
                        ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span>{RELIGION_EMOJIS[rel]}</span>
                      <span>{rel}</span>
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      2 domande
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => startNewRound(topic)}
                className="w-full py-3.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Inizia sfida ({topic === 'Tutte' ? '5 domande' : '2 domande'})</span>
              </button>
            </div>
          ) : isFinished ? (
            /* Results Screen */
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Trophy className="w-7 h-7" />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                  Sfida completata · {topic}
                </p>
                <h3 className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {sessionScore} su {questions.length} ({scorePercent}%)
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-md mx-auto">
                  {scorePercent >= 80
                    ? 'Ottima padronanza dei simboli, delle festività e del dialogo interculturale.'
                    : scorePercent >= 50
                      ? 'Buona base: esplorare le schede nel calendario aiuterà a consolidare i dettagli.'
                      : 'Un punto di partenza ideale per approfondire le tradizioni direttamente dal calendario 2026.'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => startNewRound(topic)}
                  className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rigioca stesso ambito</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStarted(false)}
                  className="flex-1 py-3 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cambia argomento
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            /* Active Question Screen */
            <div className="space-y-6">
              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2 tabular-nums">
                  <span>
                    {currentQuestion.religion !== 'Dialogo Interreligioso'
                      ? `${RELIGION_EMOJIS[currentQuestion.religion]} ${currentQuestion.religion}`
                      : '🤝 Dialogo Interreligioso'}
                  </span>
                  <span>
                    Punteggio: {sessionScore}/{questions.length}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
                    style={{
                      width: `${((currentIdx + (hasSubmitted ? 1 : 0)) / questions.length) * 100}%`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
                <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                  {currentQuestion.domanda}
                </h3>

                <div className="space-y-2.5">
                  {currentQuestion.opzioni.map((opzione, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQuestion.rispostaCorretta;

                    let optionClass =
                      'border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900';

                    if (hasSubmitted) {
                      if (isCorrect) {
                        optionClass =
                          'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-medium';
                      } else if (isSelected && !isCorrect) {
                        optionClass =
                          'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 font-medium';
                      } else {
                        optionClass = 'border-slate-200 dark:border-slate-800 opacity-45';
                      }
                    } else if (isSelected) {
                      optionClass =
                        'border-indigo-600 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => !hasSubmitted && setSelectedOption(idx)}
                        disabled={hasSubmitted}
                        className={cn(
                          'w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between text-sm font-medium cursor-pointer disabled:cursor-default',
                          optionClass
                        )}
                      >
                        <span>{opzione}</span>
                        {hasSubmitted && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 ml-2" />
                        )}
                        {hasSubmitted && isSelected && !isCorrect && (
                          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 ml-2" />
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
                    className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Conferma risposta
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div
                      className={cn(
                        'p-4 rounded-xl text-sm border',
                        selectedOption === currentQuestion.rispostaCorretta
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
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
                      className="w-full py-3 px-4 bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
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
              </div>
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
