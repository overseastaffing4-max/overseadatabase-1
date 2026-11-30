// src/components/assessment/AssessmentResults.tsx
import React, { useState, useEffect } from 'react';
import {
  Award, CheckCircle2, XCircle, Loader2,
  ClipboardCheck, BookOpen, Keyboard, ShieldCheck, TrendingUp,
  Volume2,
} from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';
import { assessmentService, normalizeString } from '../../services/assessmentService';
import {
  AssessmentSessionWithEmployee,
  AssessmentQuestion,
  AssessmentQuestionsSnapshot,
  ASSESSMENT_CONFIG,
  getCandidateDisplayName,
  getCandidateDisplayEmail,
} from '../../types/assessment';

interface AssessmentResultsProps {
  session: AssessmentSessionWithEmployee;
}

interface QuestionResult {
  question: AssessmentQuestion;
  userAnswer: string;
  isCorrect: boolean;
  userWordsMatched?: number;
  totalWords?: number;
}

export default function AssessmentResults({ session }: AssessmentResultsProps) {
  const [loading, setLoading] = useState(true);
  const [grammarResults, setGrammarResults] = useState<{
    mcq: QuestionResult[];
    fill: QuestionResult[];
  }>({ mcq: [], fill: [] });
  const [readingResults, setReadingResults] = useState<QuestionResult[]>([]);
  const [typingResults, setTypingResults] = useState<QuestionResult[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'grammar' | 'reading' | 'typing'>('overview');

  const empName = getCandidateDisplayName(session);
  const empEmail = getCandidateDisplayEmail(session);

  const pct = session.max_total > 0
    ? Math.round((session.score_total / session.max_total) * 100)
    : 0;
  const isPassed = pct >= ASSESSMENT_CONFIG.passThresholdPercent;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = session.questions_snapshot as AssessmentQuestionsSnapshot;
        const allIds = [
          ...(snap.grammar_mcq || []),
          ...(snap.grammar_fill || []),
          ...(snap.reading_mcq || []),
          ...(snap.typing || []),
        ];
        const questions = await assessmentService.getQuestionsByIds(allIds);
        const qMap = new Map<string, AssessmentQuestion>(questions.map(q => [q.id, q]));

        const userAnswers = session.answers || {};
        const grammarAns = (userAnswers.grammar || userAnswers) as Record<string, any>;
        const readingAns = (userAnswers.reading || userAnswers) as Record<string, any>;
        const typingAns = (userAnswers.typing || userAnswers) as Record<string, any>;

        // Grammar MCQ results
        const mcqRes: QuestionResult[] = [];
        (snap.grammar_mcq || []).forEach(id => {
          const q = qMap.get(id);
          if (!q) return;
          const ua = String(grammarAns[id] || '').trim();
          const isCorrect = ua !== '' && normalizeString(ua) === normalizeString(q.correct_answer);
          mcqRes.push({ question: q, userAnswer: ua, isCorrect });
        });

        // Grammar Fill results
        const fillRes: QuestionResult[] = [];
        (snap.grammar_fill || []).forEach(id => {
          const q = qMap.get(id);
          if (!q) return;
          const ua = String(grammarAns[id] || '').trim();
          const isCorrect = ua !== '' && normalizeString(ua) === normalizeString(q.correct_answer);
          fillRes.push({ question: q, userAnswer: ua, isCorrect });
        });

        // Reading results
        const readRes: QuestionResult[] = [];
        (snap.reading_mcq || []).forEach(id => {
          const q = qMap.get(id);
          if (!q) return;
          const ua = String(readingAns[id] || '').trim();
          const isCorrect = ua !== '' && normalizeString(ua) === normalizeString(q.correct_answer);
          readRes.push({ question: q, userAnswer: ua, isCorrect });
        });

        // Typing results (per-word ratio)
        const typRes: QuestionResult[] = [];
        (snap.typing || []).forEach(id => {
          const q = qMap.get(id);
          if (!q) return;
          const ua = String(typingAns[id] || '').trim();
          const target = normalizeString(q.audio_text || q.original_answer || q.correct_answer || '');
          const userNorm = normalizeString(ua);
          const targetWords = target.split(' ').filter(Boolean);
          const userWords = userNorm.split(' ').filter(Boolean);
          let matched = 0;
          targetWords.forEach((w, i) => { if (userWords[i] === w) matched++; });
          const total = targetWords.length;
          const ratio = total > 0 ? matched / total : 0;
          const isCorrect = ratio >= 0.9;
          typRes.push({
            question: q,
            userAnswer: ua,
            isCorrect,
            userWordsMatched: matched,
            totalWords: total,
          });
        });

        setGrammarResults({ mcq: mcqRes, fill: fillRes });
        setReadingResults(readRes);
        setTypingResults(typRes);
      } catch (err) {
        console.error('Error loading results:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [session]);

  const renderQuestionCard = (r: QuestionResult, index: number, kind: 'mcq' | 'fill' | 'typing') => {
    if (kind === 'typing') {
      const target = r.question.audio_text || r.question.original_answer || r.question.correct_answer || '';
      return (
        <div
          key={r.question.id}
          className={`p-4 rounded-xl border-2 ${
            r.isCorrect
              ? 'bg-emerald-50/50 border-emerald-200'
              : 'bg-rose-50/50 border-rose-200'
          }`}
        >
          <div className="flex items-start gap-3 mb-2">
            {r.isCorrect ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-gray-700">
                  Phrase #{index + 1}
                </span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                  {r.userWordsMatched}/{r.totalWords} words
                </span>
              </div>
              <div className="mt-2 p-3 rounded-lg bg-white border border-gray-200">
                <div className="flex items-start gap-2 mb-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#110195] shrink-0 mt-0.5" />
                  <span className="text-xs text-gray-500 uppercase font-bold tracking-wider">
                    Expected:
                  </span>
                </div>
                <p className="text-sm font-medium text-gray-900 italic">
                  "{target}"
                </p>
              </div>
              <div className="mt-2 p-3 rounded-lg bg-gray-50 border border-gray-200">
                <div className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">
                  Your answer:
                </div>
                <p className="text-sm text-gray-800">
                  {r.userAnswer || <span className="text-gray-400 italic">No answer</span>}
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={r.question.id}
        className={`p-4 rounded-xl border-2 ${
          r.isCorrect
            ? 'bg-emerald-50/50 border-emerald-200'
            : 'bg-rose-50/50 border-rose-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {r.isCorrect ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                Q{index + 1}
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-[#110195]">
                {r.question.level}
              </span>
            </div>
            <p className="text-sm font-medium text-gray-900 mb-3">
              {r.question.question_text}
            </p>

            {kind === 'mcq' && r.question.options && (
              <div className="space-y-1.5">
                {r.question.options.map((opt) => {
                  const isUserChoice = r.userAnswer === opt.key;
                  const isCorrectChoice = normalizeString(opt.key) === normalizeString(r.question.correct_answer);
                  return (
                    <div
                      key={opt.key}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs ${
                        isCorrectChoice
                          ? 'bg-emerald-100 text-emerald-800 font-semibold'
                          : isUserChoice
                          ? 'bg-rose-100 text-rose-800 font-semibold line-through'
                          : 'bg-white text-gray-600'
                      }`}
                    >
                      <span className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-black bg-white shrink-0">
                        {opt.key.toUpperCase()}
                      </span>
                      <span className="flex-1">{opt.text}</span>
                      {isCorrectChoice && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {isUserChoice && !isCorrectChoice && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            )}

            {kind === 'fill' && (
              <div className="space-y-1.5">
                <div className="p-2 rounded-lg bg-white border border-gray-200">
                  <div className="text-[10px] text-gray-500 uppercase font-bold mb-0.5">Your answer</div>
                  <p className={`text-sm font-semibold ${r.isCorrect ? 'text-emerald-700' : 'text-rose-700 line-through'}`}>
                    {r.userAnswer || <span className="text-gray-400 italic">No answer</span>}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] text-emerald-700 uppercase font-bold mb-0.5">Correct answer</div>
                  <p className="text-sm font-semibold text-emerald-800">
                    {r.question.original_answer || r.question.correct_answer}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <AssessmentLayout maxWidth="2xl">
        <div className="px-6 py-16 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-[#110195] mx-auto mb-3" />
          <p className="text-sm font-bold text-gray-900">Loading your results...</p>
        </div>
      </AssessmentLayout>
    );
  }

  return (
    <AssessmentLayout maxWidth="4xl">
      <div className="px-6 sm:px-10 py-8 sm:py-10">
        {/* Header */}
        <div className="text-center mb-6">
          <div
            className={`inline-flex items-center justify-center w-20 h-20 rounded-full shadow-lg mb-4 animate-in zoom-in duration-500 ${
              isPassed
                ? 'bg-gradient-to-br from-emerald-500 to-emerald-600'
                : 'bg-gradient-to-br from-amber-500 to-amber-600'
            }`}
          >
            <Award className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#110195] tracking-tight">
            Assessment Complete
          </h1>
          <p className="text-sm text-gray-600 mt-2">
            Thank you, <strong>{empName}</strong>. Here are your final results.
          </p>
        </div>

        {/* Score banner */}
        <div
          className={`rounded-2xl p-6 sm:p-8 text-center border-2 mb-6 ${
            isPassed
              ? 'bg-emerald-50 border-emerald-300'
              : 'bg-amber-50 border-amber-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-600">
            Overall Score
          </p>
          <p className={`text-6xl font-black mt-1 ${isPassed ? 'text-emerald-600' : 'text-amber-600'}`}>
            {session.score_total}
            <span className="text-3xl text-gray-400">/{session.max_total}</span>
          </p>
          <p className={`text-lg font-bold mt-2 ${isPassed ? 'text-emerald-700' : 'text-amber-700'}`}>
            {pct}% — {isPassed ? 'PASSED' : 'NOT PASSED'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Pass threshold: {ASSESSMENT_CONFIG.passThresholdPercent}%
          </p>
        </div>

        {/* Part breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-center">
            <BookOpen className="w-5 h-5 text-blue-600 mx-auto mb-1" />
            <p className="text-[10px] font-bold uppercase text-blue-600">Grammar</p>
            <p className="text-2xl font-black text-gray-900 mt-1">
              {session.score_grammar}/{session.max_grammar}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-center">
            <ClipboardCheck className="w-5 h-5 text-purple-600 mx-auto mb-1" />
            <p className="text-[10px] font-bold uppercase text-purple-600">Reading</p>
            <p className="text-2xl font-black text-gray-900 mt-1">
              {session.score_reading}/{session.max_reading}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center">
            <Keyboard className="w-5 h-5 text-amber-600 mx-auto mb-1" />
            <p className="text-[10px] font-bold uppercase text-amber-600">Typing</p>
            <p className="text-2xl font-black text-gray-900 mt-1">
              {session.score_typing}/{session.max_typing}
            </p>
          </div>
        </div>

        {/* Info definitif */}
        <div className="p-4 rounded-xl bg-[#110195]/5 border border-[#110195]/20 mb-6 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#110195] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#110195]">
              This result is final
            </p>
            <p className="text-xs text-gray-600 mt-1">
              You cannot retake this assessment. Our recruitment team has been notified and will review
              your answers. You will be contacted at <strong>{empEmail || 'your email'}</strong>.
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-4 border-b border-gray-200 pb-3">
          {[
            { key: 'overview' as const, label: 'Overview' },
            { key: 'grammar' as const, label: `Grammar (${grammarResults.mcq.length + grammarResults.fill.length})` },
            { key: 'reading' as const, label: `Reading (${readingResults.length})` },
            { key: 'typing' as const, label: `Typing (${typingResults.length})` },
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-[#110195] text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="space-y-3 max-h-[600px] overflow-y-auto">
          {activeTab === 'overview' && (
            <div className="text-center py-8 text-sm text-gray-600">
              <TrendingUp className="w-10 h-10 text-[#FC9905] mx-auto mb-3" />
              <p className="font-bold text-gray-900 mb-1">
                You answered {session.score_total} questions correctly out of {session.max_total}.
              </p>
              <p>
                Use the tabs above to review each section in detail.
              </p>
            </div>
          )}

          {activeTab === 'grammar' && (
            <>
              <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                Multiple Choice
              </div>
              {grammarResults.mcq.map((r, i) => renderQuestionCard(r, i, 'mcq'))}
              <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mt-4 mb-2">
                Fill in the Blank
              </div>
              {grammarResults.fill.map((r, i) => renderQuestionCard(r, i, 'fill'))}
            </>
          )}

          {activeTab === 'reading' && (
            <>
              {readingResults.map((r, i) => renderQuestionCard(r, i, 'mcq'))}
            </>
          )}

          {activeTab === 'typing' && (
            <>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 mb-2">
                <strong>Note:</strong> Each phrase is scored word-by-word. A phrase is considered correct
                if you typed at least 90% of the words correctly.
              </div>
              {typingResults.map((r, i) => renderQuestionCard(r, i, 'typing'))}
            </>
          )}
        </div>
      </div>
    </AssessmentLayout>
  );
}
