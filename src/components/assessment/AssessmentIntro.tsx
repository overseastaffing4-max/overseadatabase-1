// src/components/assessment/AssessmentIntro.tsx
import React, { useState, useMemo } from 'react';
import { Play, BookOpen, CheckCircle2, AlertCircle, Clock, Award, Loader2 } from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';
import {
  AssessmentSessionWithEmployee,
  AssessmentQuestionsSnapshot,
  getCandidateDisplayName,
} from '../../types/assessment';

interface AssessmentIntroProps {
  session: AssessmentSessionWithEmployee;
  onStart: () => Promise<void>;
}

export default function AssessmentIntro({ session, onStart }: AssessmentIntroProps) {
  const [starting, setStarting] = useState(false);
  const empName = getCandidateDisplayName(session);

  // Compter les questions réelles depuis le snapshot de la session
  const questionCounts = useMemo(() => {
    const snap = (session.questions_snapshot || {}) as AssessmentQuestionsSnapshot;
    return {
      grammar_mcq: snap.grammar_mcq?.length || 0,
      grammar_fill: snap.grammar_fill?.length || 0,
      reading_mcq: snap.reading_mcq?.length || 0,
      typing: snap.typing?.length || 0,
    };
  }, [session.questions_snapshot]);

  // Total Grammar = MCQ + Fill
  const grammarTotal = questionCounts.grammar_mcq + questionCounts.grammar_fill;

  // Durées en minutes (fallback si *_duration_seconds null)
  const grammarMinutes = Math.round(
    (session.grammar_duration_seconds ?? 12 * 60) / 60
  );
  const readingMinutes = Math.round(
    (session.reading_duration_seconds ?? 12 * 60) / 60
  );
  const typingMinutes = Math.round(
    (session.typing_duration_seconds ?? 6 * 60) / 60
  );

  // Total
  const totalMinutes = grammarMinutes + readingMinutes + typingMinutes;

  const handleStart = async () => {
    setStarting(true);
    try {
      await onStart();
    } catch {
      setStarting(false);
    }
  };

  return (
    <AssessmentLayout maxWidth="3xl">
      <div className="px-6 sm:px-10 py-8 sm:py-12">
        {/* Welcome */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#110195] to-[#2A17B8] shadow-lg mb-4">
            <Award className="w-8 h-8 text-[#FC9905]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#110195] tracking-tight">
            Welcome, {empName}
          </h1>
          <p className="text-sm text-gray-500 mt-2 max-w-xl mx-auto">
            You have been invited to complete a professional skills assessment for Oversea Staffing Solutions.
          </p>
        </div>

        {/* Rules card */}
        <div className="rounded-2xl border border-[#110195]/20 bg-gradient-to-br from-blue-50/40 to-amber-50/30 p-6 sm:p-8 mb-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#110195] mb-4">
            <BookOpen className="w-5 h-5 text-[#FC9905]" />
            Assessment Overview &amp; Rules
          </h2>

          <div className="space-y-3 text-sm text-gray-700">
            {/* Bloc 1 : Total duration DYNAMIQUE */}
            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Total duration: {totalMinutes} minutes</strong>
                <p className="text-xs text-gray-500 mt-0.5">The timer starts when you click "Start Assessment".</p>
              </div>
            </div>

            {/* Bloc 2 : Grammar DYNAMIQUE */}
            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Grammar &amp; Vocabulary — {grammarMinutes} minutes</strong>
                <p className="text-xs text-gray-500 mt-0.5">
                  {questionCounts.grammar_mcq} multiple choice
                  {questionCounts.grammar_fill > 0 && ` + ${questionCounts.grammar_fill} fill-in-the-blank`}
                  {' '}question{grammarTotal > 1 ? 's' : ''}.
                </p>
              </div>
            </div>

            {/* Bloc 3 : Reading DYNAMIQUE */}
            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Reading Comprehension — {readingMinutes} minutes</strong>
                <p className="text-xs text-gray-500 mt-0.5">
                  {questionCounts.reading_mcq} multiple choice question{questionCounts.reading_mcq > 1 ? 's' : ''} about customer service situations.
                </p>
              </div>
            </div>

            {/* Bloc 4 : Typing DYNAMIQUE */}
            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Typing Test — {typingMinutes} minutes</strong>
                <p className="text-xs text-gray-500 mt-0.5">
                  You will hear {questionCounts.typing} phrase{questionCounts.typing > 1 ? 's' : ''} through your speakers
                  {' '}(maximum <strong>5 replays per phrase</strong>). Type exactly what you hear.
                  Make sure your <strong>audio is turned on</strong> before starting.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Clock className="w-5 h-5 text-[#FC9905] shrink-0 mt-0.5" />
              <div>
                <strong>Time management</strong>
                <p className="text-xs text-gray-500 mt-0.5">
                  The timer turns <strong className="text-[#FC9905]">orange</strong> in the last minute.
                  When time is up, the section auto-submits and moves to the next.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <strong>Important rules</strong>
                <ul className="text-xs text-gray-500 mt-1 list-disc list-inside space-y-0.5">
                  <li>Do not refresh the page or close this tab</li>
                  <li>Do not switch to other tabs or windows</li>
                  <li>Copy / paste and right-click are disabled</li>
                  <li>Answers are saved automatically</li>
                  <li>Ensure your speakers/headphones work before starting</li>
                </ul>
              </div>
            </div>

            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Your results</strong>
                <p className="text-xs text-gray-500 mt-0.5">
                  At the end of the assessment, your score and detailed answers will be displayed.
                  <strong className="text-rose-600"> This is your only attempt — the assessment cannot be retaken.</strong>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Start button */}
        <div className="text-center">
          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className="inline-flex items-center gap-3 px-10 py-4 rounded-2xl bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold text-base shadow-lg shadow-amber-500/30 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {starting ? (
              <><Loader2 className="w-5 h-5 animate-spin" /><span>Starting...</span></>
            ) : (
              <><Play className="w-5 h-5 fill-current" /><span>Start Assessment</span></>
            )}
          </button>
          <p className="text-xs text-gray-500 mt-3">
            By clicking Start, you agree to complete this assessment honestly and without external help.
          </p>
        </div>
      </div>
    </AssessmentLayout>
  );
}
