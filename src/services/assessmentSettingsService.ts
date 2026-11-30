// src/services/assessmentSettingsService.ts
import { supabase } from '../lib/supabase';
import { registerHistoryService } from './registerHistoryService';

export type LevelChoice = 'easy' | 'intermediate' | 'advanced' | 'mixed';
export type PartKey = 'grammar' | 'reading' | 'typing';

export interface AssessmentSettings {
  id: number;
  grammar_minutes: number;
  reading_minutes: number;
  typing_minutes: number;
  grammar_mcq_count: number;
  grammar_fill_count: number;
  reading_mcq_count: number;
  typing_count: number;
  use_general_level: boolean;
  general_level: LevelChoice;
  grammar_level: LevelChoice;
  reading_level: LevelChoice;
  typing_level: LevelChoice;
  updated_at: string;
  updated_by: string | null;
}

const DEFAULT_SETTINGS: AssessmentSettings = {
  id: 1,
  grammar_minutes: 12,
  reading_minutes: 12,
  typing_minutes: 6,
  grammar_mcq_count: 20,
  grammar_fill_count: 10,
  reading_mcq_count: 20,
  typing_count: 8,
  use_general_level: true,
  general_level: 'mixed',
  grammar_level: 'mixed',
  reading_level: 'mixed',
  typing_level: 'mixed',
  updated_at: new Date().toISOString(),
  updated_by: null,
};

export interface ComputedTotals {
  totalMinutes: number;
  maxGrammar: number;
  maxReading: number;
  maxTyping: number;
  maxTotal: number;
}

export const assessmentSettingsService = {
  async get(): Promise<AssessmentSettings> {
    const { data, error } = await supabase
      .from('assessment_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error && error.code !== 'PGRST116') throw error;
    if (!data) return DEFAULT_SETTINGS;
    return data as AssessmentSettings;
  },

  async update(
    patch: Partial<Omit<AssessmentSettings, 'id' | 'updated_at' | 'updated_by'>>,
    adminEmail?: string
  ): Promise<AssessmentSettings> {
    const payload = { ...patch, updated_at: new Date().toISOString(), updated_by: adminEmail || null };
    const { data, error } = await supabase
      .from('assessment_settings')
      .update(payload)
      .eq('id', 1)
      .select()
      .single();
    if (error) throw error;

    try {
      await registerHistoryService.logAction({
        action_type: 'assessment_settings_update',
        action_description: `Mise à jour de la configuration des évaluations (durée totale: ${
          data.grammar_minutes + data.reading_minutes + data.typing_minutes
        } min)`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
      });
    } catch (e) { console.warn('log settings update failed:', e); }

    return data as AssessmentSettings;
  },

  computeTotals(s: AssessmentSettings): ComputedTotals {
    const totalMinutes = s.grammar_minutes + s.reading_minutes + s.typing_minutes;
    const maxGrammar = s.grammar_mcq_count + s.grammar_fill_count;
    const maxReading = s.reading_mcq_count;
    const maxTyping = s.typing_count;
    return {
      totalMinutes, maxGrammar, maxReading, maxTyping,
      maxTotal: maxGrammar + maxReading + maxTyping,
    };
  },

  getEffectiveLevel(part: PartKey, s: AssessmentSettings): LevelChoice {
    if (s.use_general_level) return s.general_level;
    if (part === 'grammar') return s.grammar_level;
    if (part === 'reading') return s.reading_level;
    return s.typing_level;
  },
};
