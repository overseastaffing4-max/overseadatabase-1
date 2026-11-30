// src/components/admin/settings/assessment/AssessmentSettingsModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Settings, Clock, BookOpen, ClipboardCheck, Keyboard,
  AlertCircle, Loader2, Save, CheckCircle2, Target, Hash,
} from 'lucide-react';
import {
  assessmentSettingsService,
  AssessmentSettings,
  LevelChoice,
} from '../../../../services/assessmentSettingsService';

interface Props {
  isFr: boolean;
  adminEmail?: string;
  onClose: () => void;
  onSaved: () => void;
}

const LEVEL_OPTIONS: { value: LevelChoice; labelFr: string; labelEn: string }[] = [
  { value: 'easy',         labelFr: 'Facile',        labelEn: 'Easy' },
  { value: 'intermediate', labelFr: 'Intermédiaire', labelEn: 'Intermediate' },
  { value: 'advanced',     labelFr: 'Avancé',        labelEn: 'Advanced' },
  { value: 'mixed',        labelFr: 'Mixte (tous)',  labelEn: 'Mixed (all)' },
];

function NumberInput({
  value,
  onChange,
  min = 0,
  max = 999,
  suffix = '',
}: {
  value: number;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        max={max}
        className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-bold text-gray-900 dark:text-white outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20"
      />
      {suffix && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-gray-400 pointer-events-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

function LevelSelect({
  value,
  onChange,
  isFr,
}: {
  value: LevelChoice;
  onChange: (v: LevelChoice) => void;
  isFr: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as LevelChoice)}
      className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-semibold text-gray-900 dark:text-white outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 cursor-pointer"
    >
      {LEVEL_OPTIONS.map(opt => (
        <option key={opt.value} value={opt.value}>
          {isFr ? opt.labelFr : opt.labelEn}
        </option>
      ))}
    </select>
  );
}

export function AssessmentSettingsModal({ isFr, adminEmail, onClose, onSaved }: Props) {
  const [settings, setSettings] = useState<AssessmentSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const s = await assessmentSettingsService.get();
        setSettings(s);
      } catch (err: any) {
        setError(err?.message || 'Error loading settings');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, saving]);

  const update = <K extends keyof AssessmentSettings>(key: K, value: AssessmentSettings[K]) => {
    if (!settings) return;
    setSettings({ ...settings, [key]: value });
    setError('');
    setSuccess(false);
  };

  const numUpdate = (key: keyof AssessmentSettings, raw: string) => {
    const n = parseInt(raw, 10);
    if (isNaN(n)) return;
    update(key, Math.max(0, n) as any);
  };

  const handleSave = async () => {
    if (!settings) return;

    if (settings.grammar_mcq_count < 1) {
      setError('Grammar MCQ: minimum 1.');
      return;
    }
    if (settings.reading_mcq_count < 1) {
      setError(isFr ? 'Reading: minimum 1 question.' : 'Reading: minimum 1 question.');
      return;
    }
    if (settings.typing_count < 1) {
      setError(isFr ? 'Typing: minimum 1 phrase.' : 'Typing: minimum 1 phrase.');
      return;
    }
    if (settings.grammar_minutes < 1 || settings.reading_minutes < 1 || settings.typing_minutes < 1) {
      setError(isFr ? 'Toutes les durées doivent être ≥ 1 min.' : 'All durations must be ≥ 1 min.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await assessmentSettingsService.update({
        grammar_minutes: settings.grammar_minutes,
        reading_minutes: settings.reading_minutes,
        typing_minutes: settings.typing_minutes,
        grammar_mcq_count: settings.grammar_mcq_count,
        grammar_fill_count: settings.grammar_fill_count,
        reading_mcq_count: settings.reading_mcq_count,
        typing_count: settings.typing_count,
        use_general_level: settings.use_general_level,
        general_level: settings.general_level,
        grammar_level: settings.grammar_level,
        reading_level: settings.reading_level,
        typing_level: settings.typing_level,
      }, adminEmail);
      setSuccess(true);
      setTimeout(() => { onSaved(); onClose(); }, 800);
    } catch (err: any) {
      setError(err?.message || 'Error saving');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return createPortal(
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <div className="p-8 bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-w-sm w-full text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#110195] mx-auto mb-3" />
          <p className="text-sm font-bold text-gray-900 dark:text-white">
            {isFr ? 'Chargement de la configuration...' : 'Loading settings...'}
          </p>
        </div>
      </div>,
      document.body
    );
  }

  const total = settings.grammar_minutes + settings.reading_minutes + settings.typing_minutes;
  const maxGrammar = settings.grammar_mcq_count + settings.grammar_fill_count;
  const maxReading = settings.reading_mcq_count;
  const maxTyping = settings.typing_count;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-[#110195] to-[#1e149e] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Settings className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {isFr ? 'Configuration Assessment' : 'Assessment Configuration'}
              </h3>
              <p className="text-[11px] text-white/80">
                {isFr ? 'Appliqué aux nouveaux assessments uniquement' : 'Applied to new assessments only'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Total banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#110195]/10 to-[#FC9905]/10 border border-[#110195]/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#110195]" />
                <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                  {isFr ? 'Durée totale' : 'Total Duration'}
                </span>
              </div>
              <span className="text-2xl font-black text-[#110195] dark:text-[#FC9905]">
                {total} <span className="text-sm font-bold">min</span>
              </span>
            </div>
            <p className="text-[10px] text-gray-500 mt-1">
              {isFr
                ? `Calculée automatiquement : ${settings.grammar_minutes} + ${settings.reading_minutes} + ${settings.typing_minutes} minutes`
                : `Auto-calculated: ${settings.grammar_minutes} + ${settings.reading_minutes} + ${settings.typing_minutes} minutes`}
            </p>
          </div>

          {/* Grammar card */}
          <div className="p-4 rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                Grammar &amp; Vocabulary
              </h4>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {isFr ? 'Durée' : 'Duration'}
                </label>
                <NumberInput
                  value={settings.grammar_minutes}
                  onChange={(v) => numUpdate('grammar_minutes', v)}
                  min={1} max={60}
                  suffix="min"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Hash className="w-3 h-3" /> MCQ
                </label>
                <NumberInput
                  value={settings.grammar_mcq_count}
                  onChange={(v) => numUpdate('grammar_mcq_count', v)}
                  min={1} max={50}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Hash className="w-3 h-3" /> Fill
                </label>
                <NumberInput
                  value={settings.grammar_fill_count}
                  onChange={(v) => numUpdate('grammar_fill_count', v)}
                  min={0} max={30}
                />
              </div>
            </div>
            <p className="text-[10px] text-gray-500 mt-2">
              {isFr ? `Score max Grammar : ${maxGrammar}` : `Max Grammar score: ${maxGrammar}`}
            </p>
          </div>

          {/* Reading card */}
          <div className="p-4 rounded-2xl border-2 border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20">
            <div className="flex items-center gap-2 mb-3">
              <ClipboardCheck className="w-4 h-4 text-purple-600" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">Reading Comprehension</h4>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {isFr ? 'Durée' : 'Duration'}
                </label>
                <NumberInput
                  value={settings.reading_minutes}
                  onChange={(v) => numUpdate('reading_minutes', v)}
                  min={1} max={60}
                  suffix="min"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Hash className="w-3 h-3" /> Questions
                </label>
                <NumberInput
                  value={settings.reading_mcq_count}
                  onChange={(v) => numUpdate('reading_mcq_count', v)}
                  min={1} max={50}
                />
              </div>
            </div>
            <p className="text-[10px] text-gray-500 mt-2">
              {isFr ? `Score max Reading : ${maxReading}` : `Max Reading score: ${maxReading}`}
            </p>
          </div>

          {/* Typing card */}
          <div className="p-4 rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20">
            <div className="flex items-center gap-2 mb-3">
              <Keyboard className="w-4 h-4 text-amber-600" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">Typing Test</h4>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {isFr ? 'Durée' : 'Duration'}
                </label>
                <NumberInput
                  value={settings.typing_minutes}
                  onChange={(v) => numUpdate('typing_minutes', v)}
                  min={1} max={60}
                  suffix="min"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1 flex items-center gap-1">
                  <Hash className="w-3 h-3" /> Phrases
                </label>
                <NumberInput
                  value={settings.typing_count}
                  onChange={(v) => numUpdate('typing_count', v)}
                  min={1} max={20}
                />
              </div>
            </div>
            <p className="text-[10px] text-gray-500 mt-2">
              {isFr ? `Score max Typing : ${maxTyping}` : `Max Typing score: ${maxTyping}`}
            </p>
          </div>

          {/* Level config */}
          <div className="p-4 rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-emerald-600" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                {isFr ? 'Niveau de difficulté' : 'Difficulty Level'}
              </h4>
            </div>

            <label className="flex items-center gap-2 mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.use_general_level}
                onChange={(e) => update('use_general_level', e.target.checked)}
                className="w-4 h-4 rounded accent-[#110195] cursor-pointer"
              />
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                {isFr ? 'Utiliser le même niveau pour toutes les parties' : 'Use the same level for all parts'}
              </span>
            </label>

            {settings.use_general_level ? (
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                  {isFr ? 'Niveau général' : 'General level'}
                </label>
                <LevelSelect
                  value={settings.general_level}
                  onChange={(v) => update('general_level', v)}
                  isFr={isFr}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">Grammar</label>
                  <LevelSelect value={settings.grammar_level} onChange={(v) => update('grammar_level', v)} isFr={isFr} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">Reading</label>
                  <LevelSelect value={settings.reading_level} onChange={(v) => update('reading_level', v)} isFr={isFr} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">Typing</label>
                  <LevelSelect value={settings.typing_level} onChange={(v) => update('typing_level', v)} isFr={isFr} />
                </div>
              </div>
            )}
          </div>

          {/* Error / Success */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isFr ? 'Configuration enregistrée !' : 'Configuration saved!'}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between gap-3">
          <p className="text-[10px] text-gray-500">
            {isFr ? 'Score max total :' : 'Max total score:'} <strong className="text-[#110195]">
              {maxGrammar + maxReading + maxTyping}
            </strong>
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isFr ? 'Annuler' : 'Cancel'}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#FC9905] hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-4 h-4" />}
              {isFr ? 'Enregistrer' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
