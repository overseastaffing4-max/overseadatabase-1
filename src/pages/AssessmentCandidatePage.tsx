// src/pages/AssessmentCandidatePage.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { assessmentService } from '../services/assessmentService';
import {
  AssessmentQuestion,
  AssessmentSessionWithEmployee,
  AssessmentQuestionsSnapshot,
  ASSESSMENT_CONFIG,
  getCandidateDisplayName,
} from '../types/assessment';
import AssessmentIntro from '../components/assessment/AssessmentIntro';
import GrammarPart from '../components/assessment/GrammarPart';
import ReadingPart from '../components/assessment/ReadingPart';
import TypingPart from '../components/assessment/TypingPart';
import AssessmentResults from '../components/assessment/AssessmentResults';
import NotFoundState from '../components/assessment/NotFoundState';
import DisabledState from '../components/assessment/DisabledState';
import { useAssessmentAntiCheat } from '../components/assessment/hooks/useAssessmentAntiCheat';

type Screen =
  | 'loading'
  | 'not_found'
  | 'disabled'
  | 'intro'
  | 'grammar'
  | 'reading'
  | 'typing'
  | 'results'
  | 'already_done';

export default function AssessmentCandidatePage() {
  const { slug } = useParams<{ slug: string }>();

  const [screen, setScreen] = useState<Screen>('loading');
  const [session, setSession] = useState<AssessmentSessionWithEmployee | null>(null);

  // Sanitized questions (correct_answer stripped for candidate security)
  const [grammarMcq, setGrammarMcq] = useState<AssessmentQuestion[]>([]);
  const [grammarFill, setGrammarFill] = useState<AssessmentQuestion[]>([]);
  const [readingMcq, setReadingMcq] = useState<AssessmentQuestion[]>([]);
  const [typingPhrases, setTypingPhrases] = useState<AssessmentQuestion[]>([]);

  // Answers state by category
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, string>>({});
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [typingAnswers, setTypingAnswers] = useState<Record<string, string>>({});

  const grammarAnswersRef = useRef<Record<string, string>>({});
  const readingAnswersRef = useRef<Record<string, string>>({});
  const typingAnswersRef = useRef<Record<string, string>>({});
  grammarAnswersRef.current = grammarAnswers;
  readingAnswersRef.current = readingAnswers;
  typingAnswersRef.current = typingAnswers;

  // Anti-cheat detection (only active during actual test parts)
  const isTesting = screen === 'grammar' || screen === 'reading' || screen === 'typing';
  useAssessmentAntiCheat({
    sessionId: session?.id || '',
    enabled: isTesting,
  });

  // Scroll to top when transitioning between assessment parts
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [screen]);

  // Debounced autosave
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleAutosave = useCallback(
    (updated: {
      grammar?: Record<string, string>;
      reading?: Record<string, string>;
      typing?: Record<string, string>;
    }) => {
      if (!session?.id) return;
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(async () => {
        try {
          const existing = (session.answers || {}) as Record<string, any>;
          await supabase
            .from('assessment_sessions')
            .update({
              answers: {
                ...existing,
                ...(updated.grammar !== undefined ? { grammar: updated.grammar } : {}),
                ...(updated.reading !== undefined ? { reading: updated.reading } : {}),
                ...(updated.typing !== undefined ? { typing: updated.typing } : {}),
              },
              updated_at: new Date().toISOString(),
            })
            .eq('id', session.id);
        } catch (err) {
          console.warn('Autosave failed:', err);
        }
      }, 800);
    },
    [session?.id, session?.answers]
  );

  // Initial session loader
  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      if (!slug) {
        if (isMounted) setScreen('not_found');
        return;
      }

      try {
        const fetchedSession = await assessmentService.getSessionBySlug(slug);
        if (!isMounted) return;

        if (!fetchedSession) {
          setScreen('not_found');
          return;
        }

        setSession(fetchedSession);

        if (fetchedSession.status === 'disabled') {
          setScreen('disabled');
          return;
        }

        // Restore existing answers
        const rawAnswers = (fetchedSession.answers || {}) as Record<string, any>;
        const gAns = (rawAnswers.grammar || (rawAnswers as Record<string, string>)) || {};
        const rAns = rawAnswers.reading || {};
        const tAns = rawAnswers.typing || {};

        setGrammarAnswers(gAns);
        setReadingAnswers(rAns);
        setTypingAnswers(tAns);
        grammarAnswersRef.current = gAns;
        readingAnswersRef.current = rAns;
        typingAnswersRef.current = tAns;

        // Repair missing reading/typing snapshots on active sessions if needed
        const { snapshot: snap, repairedSession } =
          await assessmentService.ensureSessionSnapshotPopulated(fetchedSession);
        if (!isMounted) return;
        const activeSession = repairedSession || fetchedSession;
        if (repairedSession) {
          setSession(repairedSession);
        }

        // Fetch question snapshots
        const [mcqG, fillG, readM, typP] = await Promise.all([
          assessmentService.getQuestionsByIds(snap.grammar_mcq || []),
          assessmentService.getQuestionsByIds(snap.grammar_fill || []),
          assessmentService.getQuestionsByIds(snap.reading_mcq || []),
          assessmentService.getQuestionsByIds(snap.typing || []),
        ]);

        if (!isMounted) return;

        // Strip correct_answer completely for candidate safety
        const strip = (q: AssessmentQuestion): AssessmentQuestion => {
          const { correct_answer, ...safeQ } = q;
          return { ...safeQ, correct_answer: '', original_answer: null } as AssessmentQuestion;
        };

        setGrammarMcq(mcqG.map(strip));
        setGrammarFill(fillG.map(strip));
        setReadingMcq(readM.map(strip));
        // Keep audio_text for typing TTS, but strip correct_answer
        setTypingPhrases(
          typP.map((q) => ({
            ...q,
            correct_answer: '',
            original_answer: null,
          }))
        );

        const hasGrammar = mcqG.length + fillG.length > 0;
        const hasReading = readM.length > 0;
        const hasTyping = typP.length > 0;

        // Determine screen (never land on an empty section if possible)
        if (activeSession.status === 'completed') {
          setScreen('results');
        } else if (activeSession.status === 'pending') {
          setScreen('intro');
        } else if (activeSession.status === 'in_progress') {
          let targetScreen: Screen = 'intro';
          if (activeSession.current_part === 'grammar') {
            if (
              (activeSession.part_grammar_ends_at &&
                new Date(activeSession.part_grammar_ends_at).getTime() <= Date.now()) ||
              !hasGrammar
            ) {
              targetScreen = hasReading ? 'reading' : hasTyping ? 'typing' : 'results';
            } else {
              targetScreen = 'grammar';
            }
          } else if (activeSession.current_part === 'reading') {
            if (
              (activeSession.part_reading_ends_at &&
                new Date(activeSession.part_reading_ends_at).getTime() <= Date.now()) ||
              !hasReading
            ) {
              targetScreen = hasTyping ? 'typing' : 'results';
            } else {
              targetScreen = 'reading';
            }
          } else if (activeSession.current_part === 'typing') {
            if (
              (activeSession.part_typing_ends_at &&
                new Date(activeSession.part_typing_ends_at).getTime() <= Date.now()) ||
              !hasTyping
            ) {
              targetScreen = 'results';
            } else {
              targetScreen = 'typing';
            }
          } else if (activeSession.current_part === 'done') {
            targetScreen = 'results';
          }
          setScreen(targetScreen);
        } else {
          setScreen('intro');
        }
      } catch (err) {
        console.error('Failed to load assessment session:', err);
        if (isMounted) setScreen('not_found');
      }
    }

    loadSession();

    return () => {
      isMounted = false;
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [slug]);

  // Handle start from Intro
  const handleStartIntro = async () => {
    if (!session?.id) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    const now = new Date();
    const grammarSeconds = session.grammar_duration_seconds
      || ASSESSMENT_CONFIG.timeLimitsSeconds.grammar
      || 12 * 60;
    const endsAt = new Date(now.getTime() + grammarSeconds * 1000).toISOString();

    try {
      const { error } = await supabase
        .from('assessment_sessions')
        .update({
          status: 'in_progress',
          current_part: 'grammar',
          started_at: session.started_at || now.toISOString(),
          part_grammar_started_at: now.toISOString(),
          part_grammar_ends_at: endsAt,
          updated_at: now.toISOString(),
        })
        .eq('id', session.id);
      if (error) throw error;

      const updated = await assessmentService.getSessionBySlug(session.slug);
      if (updated) setSession(updated);
      if (grammarMcq.length + grammarFill.length > 0) {
        setScreen('grammar');
      } else if (readingMcq.length > 0) {
        setScreen('reading');
      } else if (typingPhrases.length > 0) {
        setScreen('typing');
      } else {
        setScreen('results');
      }
    } catch (err) {
      console.error('Failed to start assessment:', err);
    }
  };

  // Grammar answer changes
  const handleGrammarAnswerChange = useCallback(
    (newAnswers: Record<string, string>) => {
      setGrammarAnswers(newAnswers);
      grammarAnswersRef.current = newAnswers;
      scheduleAutosave({ grammar: newAnswers });
    },
    [scheduleAutosave]
  );

  // Grammar submit -> Reading (or Typing if Reading is empty)
  const handleGrammarSubmit = async (answers: Record<string, string>) => {
    if (!session?.id) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setGrammarAnswers(answers);
    grammarAnswersRef.current = answers;

    if (readingMcq.length === 0) {
      await handleReadingSubmit(readingAnswersRef.current);
      return;
    }

    const now = new Date();
    const readingSeconds = session.reading_duration_seconds
      || ASSESSMENT_CONFIG.timeLimitsSeconds.reading
      || 12 * 60;
    const readingEnds = new Date(now.getTime() + readingSeconds * 1000).toISOString();

    try {
      const { error } = await supabase
        .from('assessment_sessions')
        .update({
          current_part: 'reading',
          answers: {
            ...(session.answers || {}),
            grammar: answers,
            reading: readingAnswersRef.current,
            typing: typingAnswersRef.current,
          },
          part_reading_started_at: now.toISOString(),
          part_reading_ends_at: readingEnds,
          updated_at: now.toISOString(),
        })
        .eq('id', session.id);
      if (error) throw error;

      const updated = await assessmentService.getSessionBySlug(session.slug);
      if (updated) setSession(updated);
      setScreen('reading');
    } catch (err) {
      console.error('Failed to transition to reading part:', err);
      setScreen('reading');
    }
  };

  // Reading answer changes
  const handleReadingAnswerChange = useCallback(
    (newAnswers: Record<string, string>) => {
      setReadingAnswers(newAnswers);
      readingAnswersRef.current = newAnswers;
      scheduleAutosave({ reading: newAnswers });
    },
    [scheduleAutosave]
  );

  // Reading submit -> Typing (or Results if Typing is empty)
  const handleReadingSubmit = async (answers: Record<string, string>) => {
    if (!session?.id) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setReadingAnswers(answers);
    readingAnswersRef.current = answers;

    if (typingPhrases.length === 0) {
      await handleTypingSubmit(typingAnswersRef.current);
      return;
    }

    const now = new Date();
    const typingSeconds = session.typing_duration_seconds
      || ASSESSMENT_CONFIG.timeLimitsSeconds.typing
      || 6 * 60;
    const typingEnds = new Date(now.getTime() + typingSeconds * 1000).toISOString();

    try {
      const { error } = await supabase
        .from('assessment_sessions')
        .update({
          current_part: 'typing',
          answers: {
            ...(session.answers || {}),
            grammar: grammarAnswersRef.current,
            reading: answers,
            typing: typingAnswersRef.current,
          },
          part_typing_started_at: now.toISOString(),
          part_typing_ends_at: typingEnds,
          updated_at: now.toISOString(),
        })
        .eq('id', session.id);
      if (error) throw error;

      const updated = await assessmentService.getSessionBySlug(session.slug);
      if (updated) setSession(updated);
      setScreen('typing');
    } catch (err) {
      console.error('Failed to transition to typing part:', err);
      setScreen('typing');
    }
  };

  // Typing answer changes
  const handleTypingAnswerChange = useCallback(
    (newAnswers: Record<string, string>) => {
      setTypingAnswers(newAnswers);
      typingAnswersRef.current = newAnswers;
      scheduleAutosave({ typing: newAnswers });
    },
    [scheduleAutosave]
  );

  // Typing submit -> Results
  const handleTypingSubmit = async (answers: Record<string, string>) => {
    if (!session?.id) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setTypingAnswers(answers);
    typingAnswersRef.current = answers;

    const combined = {
      grammar: grammarAnswersRef.current,
      reading: readingAnswersRef.current,
      typing: answers,
    };

    try {
      // 1. Save answers to database
      await supabase
        .from('assessment_sessions')
        .update({
          answers: combined,
          updated_at: new Date().toISOString(),
        })
        .eq('id', session.id);

      // 2. Submit for scoring
      await assessmentService.submitAnswers(session.id, combined);

      // 3. Reload session with final scores
      const updated = await assessmentService.getSessionBySlug(session.slug);
      if (updated) setSession(updated);
      setScreen('results');
    } catch (err) {
      console.error('Failed to submit final answers:', err);
    }
  };

  const handleTypingTimeUp = async () => {
    await handleTypingSubmit(typingAnswersRef.current);
  };

  const employeeName = session ? getCandidateDisplayName(session) : 'Candidate';

  if (screen === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 p-8 rounded-2xl bg-white shadow-xl border border-gray-100">
          <Loader2 className="w-10 h-10 text-[#110195] animate-spin" />
          <p className="text-sm font-semibold text-gray-700">Loading your assessment...</p>
          <p className="text-xs text-gray-400">Oversea Staffing Solutions</p>
        </div>
      </div>
    );
  }

  if (screen === 'not_found') {
    return <NotFoundState slug={slug} />;
  }

  if (screen === 'disabled') {
    return <DisabledState employeeName={employeeName} alreadyCompleted={false} />;
  }

  if (screen === 'intro' && session) {
    return <AssessmentIntro session={session} onStart={handleStartIntro} />;
  }

  if (screen === 'grammar' && session) {
    return (
      <GrammarPart
        mcqQuestions={grammarMcq}
        fillQuestions={grammarFill}
        initialAnswers={grammarAnswers}
        endsAt={session.part_grammar_ends_at || new Date(Date.now() + 12 * 60 * 1000).toISOString()}
        onAnswerChange={handleGrammarAnswerChange}
        onSubmit={handleGrammarSubmit}
        onTimeUp={() => handleGrammarSubmit(grammarAnswersRef.current)}
      />
    );
  }

  if (screen === 'reading' && session) {
    return (
      <ReadingPart
        questions={readingMcq}
        initialAnswers={readingAnswers}
        endsAt={session.part_reading_ends_at || new Date(Date.now() + 12 * 60 * 1000).toISOString()}
        onAnswerChange={handleReadingAnswerChange}
        onSubmit={handleReadingSubmit}
        onTimeUp={() => handleReadingSubmit(readingAnswersRef.current)}
      />
    );
  }

  if (screen === 'typing' && session) {
    return (
      <TypingPart
        phrases={typingPhrases}
        initialAnswers={typingAnswers}
        endsAt={session.part_typing_ends_at || new Date(Date.now() + 6 * 60 * 1000).toISOString()}
        onAnswerChange={handleTypingAnswerChange}
        onSubmit={handleTypingSubmit}
        onTimeUp={handleTypingTimeUp}
      />
    );
  }

  if ((screen === 'results' || screen === 'already_done') && session) {
    return <AssessmentResults session={session} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3 p-8 rounded-2xl bg-white shadow-xl border border-gray-100">
        <Loader2 className="w-10 h-10 text-[#110195] animate-spin" />
        <p className="text-sm font-semibold text-gray-700">Loading next section...</p>
      </div>
    </div>
  );
}
