// src/components/admin/email/settings/EmailConfigTab.tsx
import React, { useState, useEffect } from 'react';
import { Target, RefreshCw, Save, Loader2, CheckCircle2, AlertCircle, Mail } from 'lucide-react';
import { supabase } from '../../../../lib/supabase';

export default function EmailConfigTab() {
  const [dailyTarget, setDailyTarget] = useState<number>(50);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('site')
        .select('email_daily_target')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      setDailyTarget(data?.email_daily_target || 50);
    } catch (err) {
      console.warn('Erreur chargement objectif:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    if (dailyTarget < 1) {
      setFeedback({ type: 'error', msg: 'L\'objectif doit être au moins 1.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const { error } = await supabase
        .from('site')
        .update({ email_daily_target: dailyTarget })
        .eq('id', 1);
      if (error) throw error;
      setFeedback({ type: 'success', msg: `Objectif journalier mis à jour : ${dailyTarget} emails/jour.` });
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.message || 'Erreur.' });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Mail className="w-6 h-6 text-[#FC9905]" />
            <span>Configuration Email</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Définissez l'objectif journalier d'emails à envoyer
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* Card objectif */}
      <div className="max-w-3xl mx-auto bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />

        <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Target className="w-5 h-5 text-[#FC9905]" />
          <h3 className="font-bold text-lg text-gray-900 dark:text-white">
            Objectif journalier
          </h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Nombre d'emails à envoyer par jour
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="200"
                step="1"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Number(e.target.value))}
                className="flex-1 accent-[#FC9905] cursor-pointer"
              />
              <input
                type="number"
                min="1"
                max="500"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Math.max(1, Number(e.target.value)))}
                className="w-20 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-center font-bold outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
              <span className="text-sm font-semibold text-gray-500">emails</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Cet objectif sera affiché sur la page principale sous la forme "X/{dailyTarget}" dans la carte "Aujourd'hui"
            </p>
          </div>

          {feedback && (
            <div className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
            }`}>
              {feedback.type === 'success'
                ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{feedback.msg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="w-full py-3 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /><span>Enregistrement...</span></>
            ) : (
              <><Save className="w-4 h-4" /><span>Enregistrer l'objectif</span></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
