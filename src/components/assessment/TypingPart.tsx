// src/components/assessment/TypingPart.tsx
import React, { useState, useEffect } from 'react';
import {
  Volume2, RotateCcw, ChevronRight, Loader2, CheckCircle2,
  AlertCircle, Ear, SkipForward,
} from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';
import AssessmentTimer from './AssessmentTimer';
import { AssessmentQuestion } from '../../types/assessment';
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis';

interface TypingPartProps {
  phrases: AssessmentQuestion[];
  initialAnswers: Record<string, string>;
  endsAt: string;
  onAnswerChange: (answers: Record<string, string>) => void;
  onSubmit: (answers: Record<string, string>) => Promise<void>;
  onTimeUp: () => void;
}

type PhraseState = 'countdown' | 'playing' | 'ready' | 'error';

const MAX_REPLAYS = 5;

export default function TypingPart({
  phrases, initialAnswers, endsAt, onAnswerChange, onSubmit, onTimeUp,
}: TypingPartProps) {
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers || {});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [replaysUsedByPhrase, setReplaysUsedByPhrase] = useState<Record<string, number>>({});

  // Per-phrase state
  const [phraseState, setPhraseState] = useState<PhraseState>('countdown');
  const [countdown, setCountdown] = useState(3);
  const [, setAudioPlayedOnce] = useState(false);

  const { supported, speaking, error: ttsError, speak, cancel } = useSpeechSynthesis({
    lang: 'en-US',
    rate: 0.85,
    pitch: 1,
    volume: 1,
  });

  const current = phrases[currentIdx];
  const total = phrases.length;
  const answeredCount = Object.values(answers).filter(v => typeof v === 'string' && v.trim().length > 0).length;
  const progress = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
  const replaysUsed = current ? (replaysUsedByPhrase[current.id] || 0) : 0;
  const replaysRemaining = Math.max(0, MAX_REPLAYS - replaysUsed);
  const canReplay = replaysRemaining > 0;

  // Reset per-phrase state when phrase changes
  useEffect(() => {
    setPhraseState('countdown');
    setCountdown(3);
    setAudioPlayedOnce(false);
    cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx]);

  const playAudio = async () => {
    if (!current) return;
    if (!supported) {
      setPhraseState('error');
      return;
    }

    setPhraseState('playing');
    setAudioPlayedOnce(true);

    const text = current.audio_text || current.original_answer || current.question_text;

    try {
      await speak(text);
      setPhraseState('ready');
    } catch (err) {
      console.error('[TypingPart] TTS error:', err);
      setPhraseState('error');
    }
  };

  // Countdown timer
  useEffect(() => {
    if (phraseState !== 'countdown') return;
    if (countdown <= 0) {
      // Trigger play
      playAudio();
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phraseState, countdown]);

  const handleReplay = () => {
    if (speaking || !current || !canReplay) return;
    setReplaysUsedByPhrase(prev => ({
      ...prev,
      [current.id]: (prev[current.id] || 0) + 1,
    }));
    setCountdown(0);
    setPhraseState('playing');
    playAudio();
  };

  const handleRetryAfterError = () => {
    if (speaking || !current) return;
    setCountdown(0);
    setPhraseState('playing');
    playAudio();
  };

  const setAnswer = (id: string, value: string) => {
    setAnswers(prev => ({ ...prev, [id]: value }));
    onAnswerChange({ ...answers, [id]: value });
  };

  const handleNext = () => {
    cancel();
    if (currentIdx < total - 1) {
      setCurrentIdx(currentIdx + 1);
    }
  };

  const handleSkip = () => {
    cancel();
    if (currentIdx < total - 1) {
      setCurrentIdx(currentIdx + 1);
    }
  };

  const handleSubmit = async () => {
    cancel();
    setSubmitting(true);
    try { await onSubmit(answers); } finally { setSubmitting(false); }
  };

  const handleTimeUp = async () => {
    cancel();
    setSubmitting(true);
    try { await onSubmit(answers); } finally { setSubmitting(false); }
  };

  if (!current) {
    return (
      <AssessmentLayout maxWidth="3xl">
        <div className="px-6 sm:px-10 py-12 text-center">
          <p className="text-base font-semibold text-gray-800 mb-2">
            Typing Test
          </p>
          <p className="text-sm text-gray-500 mb-6">
            No phrases are available in this section. Click below to finish and view your results.
          </p>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FC9905] text-white text-sm font-bold hover:bg-[#e68a00] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Finish &amp; See Results
          </button>
        </div>
      </AssessmentLayout>
    );
  }

  const isLastPhrase = currentIdx === total - 1;

  return (
    <AssessmentLayout maxWidth="3xl">
      <AssessmentTimer endsAt={endsAt} onTimeUp={handleTimeUp} partLabel="Typing Test" />

      {/* Progress bar */}
      <div className="px-5 py-3 border-b border-gray-200 bg-gray-50/70">
        <div className="flex items-center justify-between text-xs text-gray-600 mb-1.5">
          <span className="font-semibold">
            Phrase {currentIdx + 1} of {total}
          </span>
          <span className="font-semibold text-[#110195]">
            {answeredCount} completed
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#110195] to-[#FC9905] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Content */}
      <div className="px-6 sm:px-10 py-8 sm:py-10 min-h-[460px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-amber-50 text-[#FC9905] border border-amber-200">
              Listen &amp; Type
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200">
              audio only
            </span>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
              replaysRemaining === 0
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : replaysRemaining <= 2
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-blue-50 text-[#110195] border-blue-200'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            {replaysRemaining === 0
              ? 'No replays left (5/5 used)'
              : `${replaysRemaining} of ${MAX_REPLAYS} replays left`}
          </span>
        </div>

        {/* Warning banner */}
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FC9905] shrink-0" />
          <span>
            <strong>Important:</strong> You can replay each phrase up to <strong>{MAX_REPLAYS} times</strong> maximum. Listen carefully.
          </span>
        </div>

        {/* Audio card */}
        <div className="rounded-2xl border-2 border-[#110195]/20 bg-gradient-to-br from-blue-50/40 to-amber-50/30 p-6 mb-5 text-center">
          {phraseState === 'countdown' && (
            <div className="animate-in fade-in duration-300">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#110195] mb-2">
                Get ready to listen...
              </div>
              <div className="text-7xl font-black text-[#FC9905] tabular-nums animate-pulse">
                {countdown > 0 ? countdown : 'PLAY'}
              </div>
              <div className="text-xs text-gray-500 mt-3">
                The audio will play automatically (max {MAX_REPLAYS} replays allowed)
              </div>
            </div>
          )}

          {phraseState === 'playing' && (
            <div className="animate-in fade-in duration-300">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#110195] text-white mb-3 animate-pulse">
                <Volume2 className="w-10 h-10" />
              </div>
              <div className="text-sm font-bold text-[#110195] mb-1">
                🎧 Listening...
              </div>
              <div className="flex items-center justify-center gap-1 mt-2 h-6">
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    className="w-1 bg-[#FC9905] rounded-full animate-bounce"
                    style={{
                      height: `${12 + Math.random() * 12}px`,
                      animationDelay: `${i * 0.1}s`,
                      animationDuration: '0.6s',
                    }}
                  />
                ))}
              </div>
              <div className="text-xs text-gray-600 mt-3 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                You can start typing while listening
              </div>
            </div>
          )}

          {phraseState === 'ready' && (
            <div className="animate-in fade-in duration-300">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500 text-white mb-3">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="text-sm font-bold text-emerald-700 mb-1">
                Audio finished
              </div>
              <div className="text-xs text-gray-500">
                Now type exactly what you heard below
              </div>
              {canReplay ? (
                <div className="mt-3 flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReplay}
                    disabled={speaking}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#110195]/30 text-[#110195] text-xs font-bold hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Replay Audio ({replaysRemaining} left)
                  </button>
                  <p className={`text-[11px] font-medium ${replaysRemaining <= 2 ? 'text-amber-700' : 'text-gray-500'}`}>
                    {replaysRemaining === 1
                      ? 'Warning: This is your last replay for this phrase!'
                      : `${replaysRemaining} of ${MAX_REPLAYS} replays remaining for this phrase.`}
                  </p>
                </div>
              ) : (
                <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Replay limit reached ({MAX_REPLAYS}/{MAX_REPLAYS} used). Finish typing and continue.
                </div>
              )}
            </div>
          )}

          {phraseState === 'error' && (
            <div className="animate-in fade-in duration-300">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-rose-100 text-rose-600 mb-3">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div className="text-sm font-bold text-rose-700 mb-1">
                Audio unavailable
              </div>
              <div className="text-xs text-gray-500 mb-3">
                {ttsError || 'Your browser may not support speech synthesis.'}
              </div>
              <button
                type="button"
                onClick={handleRetryAfterError}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#110195] text-white text-xs font-bold hover:bg-[#0d017a] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Try Again
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-2 ml-2 px-4 py-2 rounded-xl bg-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-300 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>
          )}
        </div>

        {/* Input */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2 flex items-center gap-2">
            <Ear className="w-3.5 h-3.5 text-[#110195]" />
            Type what you heard:
          </label>
          <textarea
            value={answers[current.id] || ''}
            onChange={(e) => setAnswer(current.id, e.target.value)}
            placeholder={phraseState === 'countdown' ? 'Waiting for the audio...' : 'Start typing as you listen...'}
            rows={3}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={phraseState === 'countdown'}
            className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-base text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 resize-none disabled:bg-gray-50 disabled:cursor-not-allowed"
          />
          <p className="text-[11px] text-gray-500 mt-1.5 flex items-start gap-1.5">
            <AlertCircle className="w-3 h-3 shrink-0 mt-0.5 text-[#FC9905]" />
            Type exactly the words you heard. Punctuation and case are not counted.
            Each correct word gives you points.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-gray-200 px-6 py-4 bg-gray-50/70 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleSkip}
          disabled={submitting || phraseState === 'playing' || isLastPhrase}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <SkipForward className="w-4 h-4" />
          Skip
        </button>

        <div className="flex items-center gap-1.5">
          {phrases.map((p, idx) => (
            <span
              key={p.id}
              className={`w-1.5 h-1.5 rounded-full ${
                idx === currentIdx
                  ? 'bg-[#FC9905] w-3'
                  : answers[p.id]?.trim()
                  ? 'bg-emerald-500'
                  : 'bg-gray-300'
              }`}
            />
          ))}
        </div>

        {!isLastPhrase ? (
          <button
            type="button"
            onClick={handleNext}
            disabled={
              submitting ||
              phraseState === 'countdown' ||
              phraseState === 'playing'
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#110195] text-white text-xs font-bold hover:bg-[#0d017a] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next Phrase
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || phraseState === 'playing'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FC9905] text-white text-xs font-bold hover:bg-[#e68a00] transition-colors cursor-pointer disabled:opacity-50 shadow-md shadow-amber-500/20"
          >
            {submitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</>
            ) : (
              <><CheckCircle2 className="w-4 h-4" /> Finish &amp; See Results</>
            )}
          </button>
        )}
      </div>
    </AssessmentLayout>
  );
}
