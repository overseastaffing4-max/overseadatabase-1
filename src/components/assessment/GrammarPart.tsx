// src/components/assessment/GrammarPart.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Loader2 } from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';
import AssessmentTimer from './AssessmentTimer';
import { AssessmentQuestion } from '../../types/assessment';

interface GrammarPartProps {
  mcqQuestions: AssessmentQuestion[];
  fillQuestions: AssessmentQuestion[];
  initialAnswers: Record<string, string>;
  endsAt: string;
  onAnswerChange: (answers: Record<string, string>) => void;
  onSubmit: (answers: Record<string, string>) => Promise<void>;
  onTimeUp: () => void;
}

export default function GrammarPart({
  mcqQuestions, fillQuestions, initialAnswers, endsAt, onAnswerChange, onSubmit, onTimeUp,
}: GrammarPartProps) {
  const allQuestions = useMemo(() => [
    ...mcqQuestions.map((q, i) => ({ ...q, kind: 'mcq' as const, number: i + 1 })),
    ...fillQuestions.map((q, i) => ({ ...q, kind: 'fill' as const, number: mcqQuestions.length + i + 1 })),
  ], [mcqQuestions, fillQuestions]);

  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers || {});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    onAnswerChange(answers);
  }, [answers, onAnswerChange]);

  const current = allQuestions[currentIdx];
  const total = allQuestions.length;
  const answeredCount = Object.values(answers).filter(v => typeof v === 'string' && v.trim().length > 0).length;
  const progress = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  const setAnswer = (id: string, value: string) => {
    setAnswers(prev => ({ ...prev, [id]: value }));
  };

  const handleTimeUp = async () => {
    setSubmitting(true);
    try { await onSubmit(answers); } finally { setSubmitting(false); }
  };

  const handleNext = () => {
    if (currentIdx < total - 1) setCurrentIdx(currentIdx + 1);
  };
  const handlePrev = () => {
    if (currentIdx > 0) setCurrentIdx(currentIdx - 1);
  };

  const currentOptions = useMemo(() => {
    if (!current?.options) return [];
    if (Array.isArray(current.options)) return current.options;
    if (typeof current.options === 'string') {
      try {
        const parsed = JSON.parse(current.options);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }, [current]);

  if (!current) {
    return (
      <AssessmentLayout maxWidth="3xl">
        <div className="px-6 sm:px-10 py-12 text-center">
          <p className="text-base font-semibold text-gray-800 mb-2">
            Grammar &amp; Vocabulary
          </p>
          <p className="text-sm text-gray-500 mb-6">
            No questions are available in this section. Click below to continue to the next part.
          </p>
          <button
            type="button"
            onClick={handleTimeUp}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FC9905] text-white text-sm font-bold hover:bg-[#e68a00] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Continue to Next Part
          </button>
        </div>
      </AssessmentLayout>
    );
  }

  return (
    <AssessmentLayout maxWidth="3xl">
      <AssessmentTimer endsAt={endsAt} onTimeUp={handleTimeUp} partLabel="Grammar & Vocabulary" />

      {/* Progress bar */}
      <div className="px-5 py-3 border-b border-gray-200 bg-gray-50/70">
        <div className="flex items-center justify-between text-xs text-gray-600 mb-1.5">
          <span className="font-semibold">Question {currentIdx + 1} of {total}</span>
          <span className="font-semibold text-[#110195]">{answeredCount} answered</span>
        </div>
        <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#110195] to-[#FC9905] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question card */}
      <div className="px-6 sm:px-10 py-8 sm:py-10 min-h-[400px]">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-blue-50 text-[#110195] border border-blue-200">
            {current.kind === 'mcq' ? 'Multiple Choice' : 'Fill in the blank'}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200">
            {current.level}
          </span>
        </div>
        <h2 className="text-base sm:text-lg font-semibold text-gray-900 leading-relaxed mb-6">
          {current.question_text}
        </h2>

        {/* MCQ options */}
        {current.kind === 'mcq' && currentOptions.length > 0 && (
          <div className="space-y-2.5">
            {currentOptions.map((opt, oIdx) => {
              const optKey = String(opt?.key ?? oIdx);
              const isSelected = answers[current.id] === optKey;
              return (
                <button
                  key={optKey}
                  type="button"
                  onClick={() => setAnswer(current.id, optKey)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#110195] text-white border-[#110195] shadow-md'
                      : 'bg-white hover:bg-gray-50 border-gray-200 hover:border-[#FC9905]'
                  }`}
                >
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                    isSelected ? 'bg-white text-[#110195]' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {optKey.toUpperCase()}
                  </span>
                  <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-gray-800'}`}>
                    {opt?.text ?? ''}
                  </span>
                  {isSelected && <CheckCircle2 className="w-5 h-5 ml-auto text-[#FC9905] shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Fill-in */}
        {current.kind === 'fill' && (
          <div>
            <input
              type="text"
              value={answers[current.id] || ''}
              onChange={(e) => setAnswer(current.id, e.target.value)}
              placeholder="Type your answer..."
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-base text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20"
            />
            <p className="text-xs text-gray-500 mt-2">
              Answer is case-insensitive. Type a single word or short phrase.
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="border-t border-gray-200 px-6 py-4 bg-gray-50/70 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handlePrev}
          disabled={currentIdx === 0 || submitting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
          {allQuestions.map((q, idx) => (
            <span key={q.id} className={`w-1.5 h-1.5 rounded-full ${
              idx === currentIdx ? 'bg-[#FC9905]' : answers[q.id] ? 'bg-emerald-500' : 'bg-gray-300'
            }`} />
          ))}
        </div>

        {currentIdx < total - 1 ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#110195] text-white text-xs font-bold hover:bg-[#0d017a] transition-colors cursor-pointer"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleTimeUp}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FC9905] text-white text-xs font-bold hover:bg-[#e68a00] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Submit Grammar
          </button>
        )}
      </div>
    </AssessmentLayout>
  );
}
