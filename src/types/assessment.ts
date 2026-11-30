// src/types/assessment.ts

export type AssessmentCategory = 'grammar_mcq' | 'grammar_fill' | 'reading_mcq' | 'typing';
export type AssessmentSessionStatus = 'pending' | 'in_progress' | 'completed' | 'disabled';
export type AssessmentPart = 'grammar' | 'reading' | 'typing' | 'done';
export type ViolationType = 'tab_switch' | 'refresh' | 'copy_attempt' | 'contextmenu' | 'devtools' | 'second_tab';

export interface AssessmentQuestion {
  id: string;
  category: AssessmentCategory;
  level: 'intermediate' | 'advanced';
  question_text: string;
  options: Array<{ key: string; text: string }> | null;
  correct_answer: string;
  original_answer: string | null;
  audio_text: string | null;
}

export interface AssessmentQuestionsSnapshot {
  grammar_mcq: string[];
  grammar_fill: string[];
  reading_mcq: string[];
  typing: string[];
}

export interface AssessmentSession {
  id: string;
  employee_id: string | null;
  candidate_first_name: string | null;
  candidate_last_name: string | null;
  candidate_email: string | null;
  candidate_phone: string | null;
  slug: string;
  status: AssessmentSessionStatus;
  current_part: AssessmentPart;
  questions_snapshot: AssessmentQuestionsSnapshot;
  answers: Record<string, any>;
  score_grammar: number;
  score_reading: number;
  score_typing: number;
  score_total: number;
  max_grammar: number;
  max_reading: number;
  max_typing: number;
  max_total: number;
  part_grammar_started_at: string | null;
  part_grammar_ends_at: string | null;
  part_reading_started_at: string | null;
  part_reading_ends_at: string | null;
  part_typing_started_at: string | null;
  part_typing_ends_at: string | null;
  grammar_duration_seconds?: number | null;
  reading_duration_seconds?: number | null;
  typing_duration_seconds?: number | null;
  started_at: string | null;
  completed_at: string | null;
  attempt_number: number;
  tab_switches: number;
  refresh_count: number;
  devtools_detected: number;
  created_at: string;
  updated_at: string;
}

export interface EmployeeForAssessment {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  photo_url: string | null;
}

export interface AssessmentSessionWithEmployee extends AssessmentSession {
  employee: EmployeeForAssessment | null;
}

export interface AssessmentViolation {
  id: string;
  session_id: string;
  violation_type: ViolationType;
  count: number;
  created_at: string;
}

export interface AssessmentAttempt {
  id: string;
  employee_id: string | null;
  session_id: string;
  attempt_number: number;
  score_grammar: number;
  score_reading: number;
  score_typing: number;
  score_total: number;
  answers_snapshot: Record<string, any> | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AssessmentStats {
  totalSessions: number;
  pendingSessions: number;
  inProgressSessions: number;
  completedSessions: number;
  disabledSessions: number;
  averageScore: number;
  passRate: number;
}

export const ASSESSMENT_CONFIG = {
  questionsPerSession: {
    grammar_mcq: 20,
    grammar_fill: 10,
    reading_mcq: 20,
    typing: 8,
  },
  timeLimitsSeconds: {
    grammar: 12 * 60,
    reading: 12 * 60,
    typing: 6 * 60,
  },
  maxScores: {
    grammar: 30,
    reading: 20,
    typing: 8,
    total: 58,
  },
  passThresholdPercent: 80,
} as const;

// ============================================================
// HELPERS — Affichage candidat (employee OU candidate_*)
// ============================================================

export function getCandidateDisplayName(session: AssessmentSessionWithEmployee): string {
  if (session.employee) {
    const n = `${session.employee.first_name || ''} ${session.employee.last_name || ''}`.trim();
    if (n) return n;
  }
  const first = session.candidate_first_name || '';
  const last = session.candidate_last_name || '';
  const full = `${first} ${last}`.trim();
  return full || 'Candidate';
}

export function getCandidateDisplayEmail(session: AssessmentSessionWithEmployee): string | null {
  return session.employee?.email || session.candidate_email || null;
}

export function getCandidateDisplayPhone(session: AssessmentSessionWithEmployee): string | null {
  return session.candidate_phone || null;
}

// ============================================================
// Anti-duplicate assessment
// ============================================================

export interface ExistingSessionMatch {
  session: AssessmentSessionWithEmployee;
  matchType: 'email' | 'phone' | 'name';
}
