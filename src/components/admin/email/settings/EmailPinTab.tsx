import React, { useState, useEffect } from 'react';
import { Lock, ShieldCheck, Loader2, AlertCircle, Clock, Save, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../../../lib/supabase';

export default function EmailPinTab() {
  const session = JSON.parse(
    sessionStorage.getItem('project_session') ||
    sessionStorage.getItem('email_settings_session') ||
    '{}'
  );
  const currentEmail = (session?.nameUser || session?.email || '').toLowerCase().trim();

  const [inactivityMinutes, setInactivityMinutes] = useState(5);
  const [savingInactivity, setSavingInactivity] = useState(false);
  const [inactivityFeedback, setInactivityFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    
    const loadInactivity = async () => {
      if (!currentEmail) return;
      try {
        const { data } = await supabase
          .from('email_user_inactivity')
          .select('inactivity_minutes')
          .eq('user_email', currentEmail)
          .maybeSingle();
        if (data) setInactivityMinutes(data.inactivity_minutes);
      } catch (err) {
        console.warn('Erreur chargement inactivité:', err);
      }
    };
    loadInactivity();
  }, [currentEmail]);

  const handleSaveInactivity = async () => {
    if (!currentEmail) {
      setInactivityFeedback({ type: 'error', message: 'Session invalide.' });
      return;
    }
    setSavingInactivity(true);
    setInactivityFeedback(null);
    try {
      const { error } = await supabase
        .from('email_user_inactivity')
        .upsert({
          user_email: currentEmail,
          inactivity_minutes: inactivityMinutes,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_email' });
      if (error) throw error;
      setInactivityFeedback({ type: 'success', message: `Minuteur mis à jour : ${inactivityMinutes} min.` });
    } catch (err: any) {
      setInactivityFeedback({ type: 'error', message: err?.message || 'Erreur.' });
    } finally {
      setSavingInactivity(false);
      setTimeout(() => setInactivityFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="pb-4 border-b border-gray-100 dark:border-gray-800">
        <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
          <Lock className="w-6 h-6 text-[#FC9905]" />
          <span>Sécurité Email</span>
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Code PIN du module Email et minuteur d'inactivité
        </p>
      </div>

      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />
        <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#FC9905]" />
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">Authentification PIN Unifiée</h3>
          </div>
          <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>project_credentials</span>
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-sm">
          <p className="font-semibold mb-1">Système de sécurité unifié</p>
          <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
            L'accès au module Email ainsi qu'à ses paramètres est désormais unifié et sécurisé par les identifiants de l'équipe (table <code>project_credentials</code>).
            Les administrateurs peuvent gérer les membres, leurs PINs individuels (6 chiffres) et leurs rôles directement dans l'onglet <strong>Admin</strong>.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm">
        <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Clock className="w-5 h-5 text-[#FC9905]" />
          <h3 className="font-bold text-lg text-gray-900 dark:text-white">Minuteur d'inactivité</h3>
        </div>

        <div className="p-3 rounded-xl bg-gradient-to-br from-[#110195]/5 to-[#FC9905]/10 border border-[#110195]/20 mb-4">
          <div className="text-xs text-gray-500 mb-1">Compte connecté</div>
          <div className="text-sm font-bold text-[#110195] dark:text-white truncate">
            {currentEmail || 'Session invalide'}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Minutes d'inactivité avant verrouillage (0 = désactivé)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="60"
                step="1"
                value={inactivityMinutes}
                onChange={(e) => setInactivityMinutes(Number(e.target.value))}
                className="flex-1 accent-[#FC9905] cursor-pointer"
              />
              <input
                type="number"
                min="0"
                max="120"
                value={inactivityMinutes}
                onChange={(e) => setInactivityMinutes(Math.max(0, Number(e.target.value)))}
                className="w-20 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-center font-bold outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
              <span className="text-sm font-semibold text-gray-500">min</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              {inactivityMinutes === 0 ? 'Minuteur désactivé' : `Verrouillage après ${inactivityMinutes} minutes d'inactivité`}
            </p>
          </div>

          {inactivityFeedback && (
            <div className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
              inactivityFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              {inactivityFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{inactivityFeedback.message}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSaveInactivity}
            disabled={savingInactivity || !currentEmail}
            className="w-full py-3 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {savingInactivity ? (
              <><Loader2 className="w-4 h-4 animate-spin" /><span>Enregistrement...</span></>
            ) : (
              <><Save className="w-4 h-4" /><span>Enregistrer le minuteur</span></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
