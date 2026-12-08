// src/services/assessmentService.ts
import { supabase } from '../lib/supabase';
import { registerHistoryService } from './registerHistoryService';
import {
  AssessmentQuestion,
  AssessmentSession,
  AssessmentSessionWithEmployee,
  AssessmentStats,
  AssessmentViolation,
  AssessmentAttempt,
  AssessmentQuestionsSnapshot,
  ExistingSessionMatch,
  ASSESSMENT_CONFIG,
} from '../types/assessment';
import {
  assessmentSettingsService,
  AssessmentSettings,
} from './assessmentSettingsService';

// ============================================================
// UTILITIES
// ============================================================

export function normalizeString(input: string | null | undefined): string {
  if (!input) return '';
  return String(input)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeEmail(input: string | null | undefined): string {
  return String(input || '').trim().toLowerCase();
}

function normalizePhone(input: string | null | undefined): string {
  return String(input || '').replace(/[\s\-\(\)\.\+]/g, '');
}

export function generateSlug(firstName: string, lastName: string): string {
  const base = normalizeString(`${firstName}-${lastName}`)
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 40);
  const random = Math.floor(100 + Math.random() * 900);
  return `${base || 'assessment'}-${random}`;
}

export function computeTypingWordRatio(userInput: string, targetText: string): number {
  const u = normalizeString(userInput).split(' ').filter(Boolean);
  const t = normalizeString(targetText).split(' ').filter(Boolean);
  if (t.length === 0) return 0;
  let correct = 0;
  t.forEach((w, i) => { if (u[i] === w) correct++; });
  return correct / t.length;
}

// ============================================================
// SERVICE
// ============================================================

export const assessmentService = {
  async _pickRandomQuestions(settings?: AssessmentSettings): Promise<AssessmentQuestionsSnapshot> {
    const s = settings || await assessmentSettingsService.get();
    const snapshot: AssessmentQuestionsSnapshot = {
      grammar_mcq: [], grammar_fill: [], reading_mcq: [], typing: [],
    };

    const pickFor = async (
      category: string,
      count: number,
      level: 'easy' | 'intermediate' | 'advanced' | 'mixed'
    ): Promise<string[]> => {
      if (count <= 0) return [];
      let query = supabase
        .from('assessment_question_bank')
        .select('id')
        .eq('category', category);

      if (level !== 'mixed') {
        query = query.eq('level', level);
      }

      const { data, error } = await query;
      if (error) throw error;
      let ids = (data || []).map((q: any) => q.id as string);

      // Fallback: if level filter returned fewer than requested (e.g. 0), fill from closest levels in the same category
      if (level !== 'mixed' && ids.length < count) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('assessment_question_bank')
          .select('id, level')
          .eq('category', category);
        if (!fallbackError && fallbackData) {
          const existingSet = new Set(ids);
          const priorityOrder: Record<string, string[]> = {
            advanced: ['intermediate', 'easy'],
            intermediate: ['advanced', 'easy'],
            easy: ['intermediate', 'advanced'],
          };
          const order = priorityOrder[level] || [];
          const remainingPool = fallbackData.filter((q: any) => !existingSet.has(q.id));
          const extra: string[] = [];
          for (const lvl of order) {
            const group = remainingPool
              .filter((q: any) => q.level === lvl)
              .map((q: any) => q.id as string)
              .sort(() => Math.random() - 0.5);
            extra.push(...group);
          }
          const extraSet = new Set(extra);
          const rest = remainingPool
            .map((q: any) => q.id as string)
            .filter((id) => !extraSet.has(id))
            .sort(() => Math.random() - 0.5);
          ids = [...ids.sort(() => Math.random() - 0.5), ...extra, ...rest];
          return ids.slice(0, count);
        }
      }

      const shuffled = ids.sort(() => Math.random() - 0.5);
      return shuffled.slice(0, count);
    };

    const grammarLevel = assessmentSettingsService.getEffectiveLevel('grammar', s);
    const readingLevel = assessmentSettingsService.getEffectiveLevel('reading', s);
    const typingLevel  = assessmentSettingsService.getEffectiveLevel('typing', s);

    snapshot.grammar_mcq  = await pickFor('grammar_mcq', s.grammar_mcq_count, grammarLevel);
    snapshot.grammar_fill = await pickFor('grammar_fill', s.grammar_fill_count, grammarLevel);
    snapshot.reading_mcq  = await pickFor('reading_mcq', s.reading_mcq_count, readingLevel);
    snapshot.typing       = await pickFor('typing', s.typing_count, typingLevel);

    return snapshot;
  },

  async ensureSessionSnapshotPopulated(
    session: AssessmentSessionWithEmployee
  ): Promise<{ snapshot: AssessmentQuestionsSnapshot; repairedSession?: AssessmentSessionWithEmployee }> {
    const snap = (session.questions_snapshot || {
      grammar_mcq: [],
      grammar_fill: [],
      reading_mcq: [],
      typing: [],
    }) as AssessmentQuestionsSnapshot;

    if (session.status === 'completed' || session.status === 'disabled') {
      return { snapshot: snap };
    }

    const needsReading = (!snap.reading_mcq || snap.reading_mcq.length === 0) && (session.max_reading ?? 0) > 0;
    const needsTyping = (!snap.typing || snap.typing.length === 0) && (session.max_typing ?? 0) > 0;

    if (!needsReading && !needsTyping) {
      return { snapshot: snap };
    }

    try {
      const settings = await assessmentSettingsService.get();
      const targetSettings: AssessmentSettings = {
        ...settings,
        reading_mcq_count: session.max_reading || settings.reading_mcq_count,
        typing_count: session.max_typing || settings.typing_count,
      };
      const fresh = await this._pickRandomQuestions(targetSettings);
      const mergedSnap: AssessmentQuestionsSnapshot = {
        grammar_mcq: snap.grammar_mcq || [],
        grammar_fill: snap.grammar_fill || [],
        reading_mcq: needsReading ? fresh.reading_mcq : (snap.reading_mcq || []),
        typing: needsTyping ? fresh.typing : (snap.typing || []),
      };

      const patch: Record<string, any> = {
        questions_snapshot: mergedSnap,
        updated_at: new Date().toISOString(),
      };

      // If user already landed in 'reading' while it was empty and its timer expired, grant fresh reading time
      if (
        needsReading &&
        mergedSnap.reading_mcq.length > 0 &&
        session.current_part === 'reading' &&
        (!session.part_reading_ends_at || new Date(session.part_reading_ends_at).getTime() <= Date.now())
      ) {
        const now = new Date();
        const readingSeconds = session.reading_duration_seconds
          || ASSESSMENT_CONFIG.timeLimitsSeconds.reading
          || 12 * 60;
        patch.part_reading_started_at = now.toISOString();
        patch.part_reading_ends_at = new Date(now.getTime() + readingSeconds * 1000).toISOString();
      }

      const { error } = await supabase
        .from('assessment_sessions')
        .update(patch)
        .eq('id', session.id);

      if (!error) {
        const refreshed = await this.getSessionBySlug(session.slug);
        return {
          snapshot: mergedSnap,
          repairedSession: refreshed || { ...session, ...patch, questions_snapshot: mergedSnap },
        };
      }

      return { snapshot: mergedSnap };
    } catch (err) {
      console.warn('ensureSessionSnapshotPopulated failed:', err);
      return { snapshot: snap };
    }
  },

  async createSession(params: {
    employeeId: string;
    adminEmail?: string;
  }): Promise<AssessmentSession> {
    const { data: emp, error: empErr } = await supabase
      .from('user_information')
      .select('first_name, last_name')
      .eq('id', params.employeeId)
      .single();
    if (empErr) throw empErr;
    if (!emp) throw new Error('Employee not found');

    let slug = generateSlug(emp.first_name, emp.last_name);
    for (let i = 0; i < 5; i++) {
      const { data: existing } = await supabase
        .from('assessment_sessions')
        .select('id')
        .eq('slug', slug)
        .maybeSingle();
      if (!existing) break;
      slug = generateSlug(emp.first_name, emp.last_name);
    }

    const settings = await assessmentSettingsService.get();
    const totals = assessmentSettingsService.computeTotals(settings);
    const snapshot = await this._pickRandomQuestions(settings);

    const { data, error } = await supabase
      .from('assessment_sessions')
      .insert({
        employee_id: params.employeeId,
        slug,
        status: 'pending',
        current_part: 'grammar',
        questions_snapshot: snapshot,
        answers: {},
        max_grammar: totals.maxGrammar,
        max_reading: totals.maxReading,
        max_typing: totals.maxTyping,
        max_total: totals.maxTotal,
        grammar_duration_seconds: settings.grammar_minutes * 60,
        reading_duration_seconds: settings.reading_minutes * 60,
        typing_duration_seconds: settings.typing_minutes * 60,
        attempt_number: 1,
      })
      .select()
      .single();
    if (error) throw error;

    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_create',
        action_description: `Création d'une session d'évaluation pour ${emp.first_name} ${emp.last_name}`,
        employee_id: params.employeeId,
        employee_name: `${emp.first_name} ${emp.last_name}`,
        admin_email: params.adminEmail || 'admin@overseastaffing.com',
      });
    } catch (e) { console.warn('log assessment_create failed:', e); }

    return data;
  },

  async findExistingSessionByCandidate(params: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  }): Promise<ExistingSessionMatch | null> {
    const normEmail = normalizeEmail(params.email);
    const normPhone = normalizePhone(params.phone);
    const normFirst = String(params.firstName || '').trim().toLowerCase();
    const normLast = String(params.lastName || '').trim().toLowerCase();

    // Fetch candidate-created sessions (employee_id IS NULL), recent first
    const { data: all, error } = await supabase
      .from('assessment_sessions')
      .select(`
        *,
        employee:user_information!employee_id (id, first_name, last_name, email, status, photo_url)
      `)
      .is('employee_id', null)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('findExistingSessionByCandidate query error:', error);
      return null;
    }
    if (!all || all.length === 0) return null;

    // ============ Priority 1: Email match ============
    if (normEmail) {
      const match = all.find((s: any) =>
        normalizeEmail(s.candidate_email) === normEmail
      );
      if (match) return { session: match as AssessmentSessionWithEmployee, matchType: 'email' };
    }

    // ============ Priority 2: Phone match (normalized) ============
    if (normPhone) {
      const match = all.find((s: any) =>
        normalizePhone(s.candidate_phone) === normPhone
      );
      if (match) return { session: match as AssessmentSessionWithEmployee, matchType: 'phone' };
    }

    // ============ Priority 3: Full name match (case-insensitive) ============
    if (normFirst && normLast) {
      const match = all.find((s: any) =>
        String(s.candidate_first_name || '').trim().toLowerCase() === normFirst &&
        String(s.candidate_last_name || '').trim().toLowerCase() === normLast
      );
      if (match) return { session: match as AssessmentSessionWithEmployee, matchType: 'name' };
    }

    return null;
  },

  async createSessionFromCandidate(params: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  }): Promise<AssessmentSession> {
    const firstName = params.firstName.trim();
    const lastName = params.lastName.trim();
    const email = params.email.trim().toLowerCase();
    const phone = params.phone.trim();

    if (!firstName || !lastName || !email || !phone) {
      throw new Error('All fields are required.');
    }

    // Generate unique slug
    let slug = generateSlug(firstName, lastName);
    for (let i = 0; i < 5; i++) {
      const { data: existing } = await supabase
        .from('assessment_sessions')
        .select('id')
        .eq('slug', slug)
        .maybeSingle();
      if (!existing) break;
      slug = generateSlug(firstName, lastName);
    }

    const settings = await assessmentSettingsService.get();
    const totals = assessmentSettingsService.computeTotals(settings);
    const snapshot = await this._pickRandomQuestions(settings);

    const { data, error } = await supabase
      .from('assessment_sessions')
      .insert({
        employee_id: null,
        candidate_first_name: firstName,
        candidate_last_name: lastName,
        candidate_email: email,
        candidate_phone: phone,
        slug,
        status: 'pending',
        current_part: 'grammar',
        questions_snapshot: snapshot,
        answers: {},
        max_grammar: totals.maxGrammar,
        max_reading: totals.maxReading,
        max_typing: totals.maxTyping,
        max_total: totals.maxTotal,
        grammar_duration_seconds: settings.grammar_minutes * 60,
        reading_duration_seconds: settings.reading_minutes * 60,
        typing_duration_seconds: settings.typing_minutes * 60,
        attempt_number: 1,
      })
      .select()
      .single();

    if (error) throw error;

    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_create_public',
        action_description: `Nouvelle évaluation publique créée par ${firstName} ${lastName} (${email})`,
        employee_name: `${firstName} ${lastName}`,
        admin_email: 'public-form@overseastaffing.com',
      });
    } catch (e) {
      console.warn('log public create failed:', e);
    }

    return data;
  },

  async getAllSessions(): Promise<AssessmentSessionWithEmployee[]> {
    const { data, error } = await supabase
      .from('assessment_sessions')
      .select(`
        *,
        employee:user_information!employee_id (
          id, first_name, last_name, email, status, photo_url
        )
      `)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async getSessionBySlug(slug: string): Promise<AssessmentSessionWithEmployee | null> {
    const { data, error } = await supabase
      .from('assessment_sessions')
      .select(`
        *,
        employee:user_information!employee_id (
          id, first_name, last_name, email, status, photo_url
        )
      `)
      .eq('slug', slug)
      .maybeSingle();
    if (error && error.code !== 'PGRST116') throw error;
    return data || null;
  },

  async getSessionById(sessionId: string): Promise<AssessmentSession | null> {
    const { data, error } = await supabase
      .from('assessment_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();
    if (error && error.code !== 'PGRST116') throw error;
    return data || null;
  },

  async getStats(): Promise<AssessmentStats> {
    const { data, error } = await supabase
      .from('assessment_sessions')
      .select('status, score_total, max_total');
    if (error) throw error;
    const sessions = data || [];
    const total = sessions.length;
    const pending = sessions.filter((s: any) => s.status === 'pending').length;
    const inProgress = sessions.filter((s: any) => s.status === 'in_progress').length;
    const completed = sessions.filter((s: any) => s.status === 'completed');
    const disabled = sessions.filter((s: any) => s.status === 'disabled').length;
    const avgScore = completed.length > 0
      ? Math.round((completed.reduce((sum: number, s: any) => sum + (s.score_total || 0), 0) / completed.length) * 10) / 10
      : 0;
    const passRate = completed.length > 0
      ? Math.round(
          (completed.filter((s: any) => {
            const max = s.max_total || ASSESSMENT_CONFIG.maxScores.total;
            return (s.score_total / max) * 100 >= ASSESSMENT_CONFIG.passThresholdPercent;
          }).length / completed.length) * 100
        )
      : 0;
    return {
      totalSessions: total, pendingSessions: pending, inProgressSessions: inProgress,
      completedSessions: completed.length, disabledSessions: disabled,
      averageScore: avgScore, passRate,
    };
  },

  async disableSession(sessionId: string, adminEmail?: string): Promise<void> {
    const { data: session } = await supabase
      .from('assessment_sessions')
      .select('slug, employee:user_information!employee_id(first_name, last_name)')
      .eq('id', sessionId)
      .maybeSingle();
    const { error } = await supabase
      .from('assessment_sessions')
      .update({ status: 'disabled', updated_at: new Date().toISOString() })
      .eq('id', sessionId);
    if (error) throw error;
    try {
      const emp: any = (session as any)?.employee;
      await registerHistoryService.logAction({
        action_type: 'assessment_disable',
        action_description: `Désactivation du lien d'évaluation pour ${emp?.first_name || ''} ${emp?.last_name || ''}`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
      });
    } catch (e) { console.warn('log assessment_disable failed:', e); }
  },

  async enableSession(sessionId: string, adminEmail?: string): Promise<void> {
    const { error } = await supabase
      .from('assessment_sessions')
      .update({ status: 'pending', updated_at: new Date().toISOString() })
      .eq('id', sessionId);
    if (error) throw error;
    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_enable',
        action_description: `Réactivation du lien d'évaluation`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
      });
    } catch {}
  },

  async restartSession(sessionId: string, adminEmail?: string): Promise<AssessmentSession> {
    const { data: current, error: fErr } = await supabase
      .from('assessment_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();
    if (fErr) throw fErr;
    if (!current) throw new Error('Session not found');

    try {
      await supabase.from('assessment_attempts').insert({
        employee_id: current.employee_id ?? null,
        session_id: sessionId,
        attempt_number: current.attempt_number,
        score_grammar: current.score_grammar,
        score_reading: current.score_reading,
        score_typing: current.score_typing,
        score_total: current.score_total,
        answers_snapshot: current.answers,
        started_at: current.started_at,
        completed_at: current.completed_at,
      });
    } catch (e) { console.warn('attempt snapshot failed:', e); }

    const newSnapshot = await this._pickRandomQuestions();
    const { data: updated, error } = await supabase
      .from('assessment_sessions')
      .update({
        status: 'pending',
        current_part: 'grammar',
        questions_snapshot: newSnapshot,
        answers: {},
        score_grammar: 0, score_reading: 0, score_typing: 0, score_total: 0,
        part_grammar_started_at: null, part_grammar_ends_at: null,
        part_reading_started_at: null, part_reading_ends_at: null,
        part_typing_started_at: null, part_typing_ends_at: null,
        started_at: null, completed_at: null,
        attempt_number: current.attempt_number + 1,
        tab_switches: 0, refresh_count: 0, devtools_detected: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId)
      .select()
      .single();
    if (error) throw error;
    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_restart',
        action_description: `Redémarrage de la session d'évaluation (tentative ${current.attempt_number + 1})`,
        employee_id: current.employee_id,
        admin_email: adminEmail || 'admin@overseastaffing.com',
      });
    } catch {}
    return updated;
  },

  async deleteSession(sessionId: string, adminEmail?: string): Promise<void> {
    const { error } = await supabase.from('assessment_sessions').delete().eq('id', sessionId);
    if (error) throw error;
    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_delete',
        action_description: `Suppression définitive d'une session d'évaluation`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
      });
    } catch {}
  },

  async getQuestionsByIds(ids: string[]): Promise<AssessmentQuestion[]> {
    if (!ids || ids.length === 0) return [];
    const { data, error } = await supabase
      .from('assessment_question_bank')
      .select('*')
      .in('id', ids);
    if (error) throw error;
    return data || [];
  },

  async getSessionQuestionsForAdmin(sessionId: string): Promise<{
    grammar_mcq: AssessmentQuestion[];
    grammar_fill: AssessmentQuestion[];
    reading_mcq: AssessmentQuestion[];
    typing: AssessmentQuestion[];
  }> {
    const { data: session } = await supabase
      .from('assessment_sessions')
      .select('questions_snapshot')
      .eq('id', sessionId)
      .single();
    if (!session) throw new Error('Session not found');
    const snap = session.questions_snapshot as AssessmentQuestionsSnapshot;
    return {
      grammar_mcq: await this.getQuestionsByIds(snap.grammar_mcq || []),
      grammar_fill: await this.getQuestionsByIds(snap.grammar_fill || []),
      reading_mcq: await this.getQuestionsByIds(snap.reading_mcq || []),
      typing: await this.getQuestionsByIds(snap.typing || []),
    };
  },

  async getAttemptsBySession(sessionId: string): Promise<AssessmentAttempt[]> {
    const { data, error } = await supabase
      .from('assessment_attempts')
      .select('*')
      .eq('session_id', sessionId)
      .order('attempt_number', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async getViolationsBySession(sessionId: string): Promise<AssessmentViolation[]> {
    const { data, error } = await supabase
      .from('assessment_violations')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async getCandidateFullHistory(params: {
    email: string | null;
    phone: string | null;
    excludeSessionId?: string;
  }): Promise<{
    sessions: AssessmentSessionWithEmployee[];
    attempts: AssessmentAttempt[];
  }> {
    const normEmail = (params.email || '').trim().toLowerCase();
    const normPhone = (params.phone || '').replace(/[\s\-\(\)\.\+]/g, '');

    if (!normEmail && !normPhone) {
      return { sessions: [], attempts: [] };
    }

    // 1. Fetch all sessions for this candidate (by email OR phone)
    const query = supabase
      .from('assessment_sessions')
      .select(`
        *,
        employee:user_information!employee_id (id, first_name, last_name, email, status, photo_url)
      `)
      .is('employee_id', null)
      .order('created_at', { ascending: false });

    // We fetch all candidate sessions then filter in JS (normEmail/normPhone)
    const { data: rawSessions, error: sessErr } = await query;
    if (sessErr) {
      console.warn('getCandidateFullHistory sessions error:', sessErr);
      return { sessions: [], attempts: [] };
    }

    const sessions = (rawSessions || []).filter((s: any) => {
      if (params.excludeSessionId && s.id === params.excludeSessionId) return false;
      const sEmail = (s.candidate_email || '').trim().toLowerCase();
      const sPhone = (s.candidate_phone || '').replace(/[\s\-\(\)\.\+]/g, '');
      return (normEmail && sEmail === normEmail) || (normPhone && sPhone === normPhone);
    }) as AssessmentSessionWithEmployee[];

    // 2. Fetch all attempts for these sessions
    if (sessions.length === 0) {
      return { sessions: [], attempts: [] };
    }

    const sessionIds = sessions.map(s => s.id);
    const { data: attemptsData, error: attErr } = await supabase
      .from('assessment_attempts')
      .select('*')
      .in('session_id', sessionIds)
      .order('created_at', { ascending: false });

    if (attErr) {
      console.warn('getCandidateFullHistory attempts error:', attErr);
    }

    return {
      sessions,
      attempts: (attemptsData || []) as AssessmentAttempt[],
    };
  },

  async submitAnswers(sessionId: string, answers: Record<string, any>): Promise<{
    score_grammar: number; score_reading: number; score_typing: number; score_total: number;
  }> {
    const { data: session, error: fErr } = await supabase
      .from('assessment_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();
    if (fErr) throw fErr;

    const snap = session.questions_snapshot as AssessmentQuestionsSnapshot;
    const allIds = [
      ...(snap.grammar_mcq || []),
      ...(snap.grammar_fill || []),
      ...(snap.reading_mcq || []),
      ...(snap.typing || []),
    ];
    const questions = await this.getQuestionsByIds(allIds);
    const qMap = new Map<string, AssessmentQuestion>(questions.map(q => [q.id, q]));

    const getAns = (id: string, cat: 'grammar' | 'reading' | 'typing') => {
      if (answers[id] !== undefined) return answers[id];
      if (answers[cat] && answers[cat][id] !== undefined) return answers[cat][id];
      return undefined;
    };

    let grammarScore = 0;
    (snap.grammar_mcq || []).forEach(id => {
      const q = qMap.get(id); if (!q) return;
      const val = getAns(id, 'grammar');
      if (val && normalizeString(val) === normalizeString(q.correct_answer)) grammarScore++;
    });
    (snap.grammar_fill || []).forEach(id => {
      const q = qMap.get(id); if (!q) return;
      const val = getAns(id, 'grammar');
      if (val && normalizeString(val) === normalizeString(q.correct_answer)) grammarScore++;
    });

    let readingScore = 0;
    (snap.reading_mcq || []).forEach(id => {
      const q = qMap.get(id); if (!q) return;
      const val = getAns(id, 'reading');
      if (val && normalizeString(val) === normalizeString(q.correct_answer)) readingScore++;
    });

    let typingScore = 0;
    (snap.typing || []).forEach(id => {
      const q = qMap.get(id); if (!q) return;
      const target = q.audio_text || q.correct_answer;
      const val = getAns(id, 'typing');
      if (val && target) {
        const ratio = computeTypingWordRatio(String(val), String(target));
        if (ratio >= 0.9) typingScore += 1;
        else if (ratio >= 0.5) typingScore += 0.5;
      }
    });

    const total = grammarScore + readingScore + typingScore;

    const { error } = await supabase
      .from('assessment_sessions')
      .update({
        answers,
        score_grammar: Math.round(grammarScore),
        score_reading: Math.round(readingScore),
        score_typing: Math.round(typingScore),
        score_total: Math.round(total),
        status: 'completed',
        current_part: 'done',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);
    if (error) throw error;

    return {
      score_grammar: Math.round(grammarScore),
      score_reading: Math.round(readingScore),
      score_typing: Math.round(typingScore),
      score_total: Math.round(total),
    };
  },
};
