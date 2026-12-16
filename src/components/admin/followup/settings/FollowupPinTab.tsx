import React, { useState, useEffect } from 'react';
import {
  Clock,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { followupInactivityService } from '../../../../services/followupInactivityService';
import { siteService } from '../../../../services/siteService';
import { followupHistoryService } from '../../../../services/followupHistoryService';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';
import { FOLLOWUP_SETTINGS_SESSION_KEY } from './FollowupSettingsPinGuard';

export default function FollowupPinTab() {
  const { t } = useFollowupLanguage();
  useLanguageSync();

  const session = (() => {
    try {
      const raw = sessionStorage.getItem(FOLLOWUP_SETTINGS_SESSION_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })();

  const currentUser = (session?.nameUser || '').trim();
  const currentRole = (session?.role || '').toLowerCase().trim();

  const isSuperAdmin = ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'].includes(currentRole);

  // Module PIN (site.followup_pin) states
  const [currentModulePin, setCurrentModulePin] = useState<string>('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loadingPin, setLoadingPin] = useState(true);
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Inactivity timer states
  const [minutes, setMinutes] = useState<number>(5);
  const [loadingTimer, setLoadingTimer] = useState(true);
  const [savingTimer, setSavingTimer] = useState(false);
  const [timerFeedback, setTimerFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const loadData = async () => {
    setLoadingPin(true);
    setLoadingTimer(true);
    try {
      const [pinVal, m] = await Promise.all([
        siteService.getFollowupPin(),
        followupInactivityService.getMinutes(currentUser),
      ]);
      setCurrentModulePin(pinVal);
      setMinutes(m);
    } catch {}
    setLoadingPin(false);
    setLoadingTimer(false);
  };

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const handleSaveModulePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setPinFeedback(null);

    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanNew || cleanNew.length < 4) {
      setPinFeedback({
        type: 'error',
        msg: t('Le code PIN doit comporter au moins 4 chiffres.', 'The PIN code must be at least 4 digits.'),
      });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setPinFeedback({
        type: 'error',
        msg: t('Les codes PIN saisis ne correspondent pas.', 'The entered PIN codes do not match.'),
      });
      return;
    }

    setSavingPin(true);
    try {
      const res = await siteService.updateFollowupPin(cleanNew, currentUser || 'Super Admin');
      if (res.success) {
        setCurrentModulePin(cleanNew);
        setNewPin('');
        setConfirmPin('');
        setPinFeedback({
          type: 'success',
          msg: t(
            'Code PIN du module /followup (site.followup_pin) mis à jour avec succès.',
            'Module /followup PIN (site.followup_pin) updated successfully.'
          ),
        });
        try {
          await followupHistoryService.logAction({
            action_type: 'update_followup_pin',
            action_description: `Modification du PIN partagé du module /followup par ${currentUser || 'Super Admin'}`,
            admin_email: currentUser || 'Super Admin',
            user_name: currentUser || 'Super Admin',
          });
        } catch {}
      } else {
        setPinFeedback({
          type: 'error',
          msg: res.error || t('Erreur lors de la mise à jour.', 'Error updating PIN.'),
        });
      }
    } catch (err: any) {
      setPinFeedback({
        type: 'error',
        msg: err?.message || t('Erreur lors de la mise à jour.', 'Error updating PIN.'),
      });
    } finally {
      setSavingPin(false);
      setTimeout(() => setPinFeedback(null), 5000);
    }
  };

  const handleSaveTimer = async () => {
    if (!currentUser) {
      setTimerFeedback({ type: 'error', msg: t('Session invalide.', 'Invalid session.') });
      return;
    }
    setSavingTimer(true);
    setTimerFeedback(null);
    const ok = await followupInactivityService.setMinutes(currentUser, minutes);
    if (ok) {
      setTimerFeedback({
        type: 'success',
        msg: t(`Minuteur enregistré : ${minutes} min pour ${currentUser}.`, `Timer saved: ${minutes} min for ${currentUser}.`),
      });
      try {
        localStorage.setItem('followup_inactivity_timer', String(minutes));
      } catch {}
    } else {
      setTimerFeedback({ type: 'error', msg: t('Erreur lors de la sauvegarde.', 'Error while saving.') });
    }
    setSavingTimer(false);
    setTimeout(() => setTimerFeedback(null), 5000);
  };

  if (!isSuperAdmin) {
    return (
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
          {t('Accès réservé aux Super Admins', 'Access reserved for Super Admins')}
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          {t(
            'Seuls les Super Admins peuvent afficher ou modifier le code PIN partagé du module /followup.',
            'Only Super Admins can view or update the shared /followup module PIN.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Lock className="w-6 h-6 text-[#FC9905]" />
            <span>{t('Sécurité & Code PIN Follow-up', 'Follow-up Security & PIN Code')}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t(
              'Gestion du PIN partagé du module /followup (site.followup_pin) et minuteur d\'inactivité',
              'Shared /followup module PIN (site.followup_pin) management and inactivity timer'
            )}
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loadingPin || loadingTimer}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingPin || loadingTimer ? 'animate-spin text-[#FC9905]' : ''}`} />
          {t('Actualiser', 'Refresh')}
        </button>
      </div>

      {/* Card user info */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-[#110195]/5 to-[#FC9905]/10 border border-[#110195]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs text-gray-500 mb-0.5">{t('Compte connecté', 'Connected Account')}</div>
          <div className="text-sm font-bold text-[#110195] dark:text-white truncate">
            {currentUser || t('Session active', 'Active session')}
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FC9905]" />
          <span>{t('Super Admin (Accès PIN Complet)', 'Super Admin (Full PIN Access)')}</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 1. CODE PIN PARTAGÉ DU MODULE /followup (site.followup_pin)  */}
      {/* ============================================================ */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#FC9905]" />
            <div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                {t('Code PIN du module /followup', '/followup Module PIN Code')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t(
                  'PIN partagé protégeant uniquement l\'accès au module /followup (les paramètres utilisent project_credentials)',
                  'Shared PIN protecting only /followup module access (settings use project_credentials)'
                )}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            site.followup_pin
          </span>
        </div>

        <div className="mb-6 p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700 flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              {t('Code PIN actuel', 'Current PIN Code')}
            </span>
            <span className="font-mono text-xl font-bold tracking-[0.3em] text-[#110195] dark:text-white">
              {loadingPin ? '••••••' : showCurrentPin ? currentModulePin : '••••••'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowCurrentPin((prev) => !prev)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-1.5 cursor-pointer"
          >
            {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showCurrentPin ? t('Masquer', 'Hide') : t('Afficher', 'Show')}</span>
          </button>
        </div>

        <form onSubmit={handleSaveModulePin} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t('Nouveau code PIN (4-8 chiffres)', 'New PIN code (4-8 digits)')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                placeholder="••••••"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 font-mono text-lg font-bold tracking-widest text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t('Confirmer le code PIN', 'Confirm PIN code')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                placeholder="••••••"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 font-mono text-lg font-bold tracking-widest text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {pinFeedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                pinFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
              }`}
            >
              {pinFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{pinFeedback.msg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={savingPin || newPin.length < 4 || confirmPin.length < 4}
            className="w-full py-3 px-5 bg-[#110195] hover:bg-[#0d017a] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {savingPin ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('Enregistrement...', 'Saving...')}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t('Mettre à jour site.followup_pin', 'Update site.followup_pin')}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* ============================================================ */}
      {/* 2. INACTIVITY TIMER CARD                                     */}
      {/* ============================================================ */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm">
        <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Clock className="w-5 h-5 text-[#FC9905]" />
          <div>
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">
              {t('Minuteur d\'inactivité', 'Inactivity Timer')}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('Chaque utilisateur configure son propre minuteur enregistré en base', 'Each user configures their own timer, stored in the database')}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              {t('Minutes d\'inactivité avant verrouillage (0 = désactivé)', 'Inactivity minutes before lock (0 = disabled)')}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="60"
                step="1"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="flex-1 accent-[#FC9905] cursor-pointer"
              />
              <input
                type="number"
                min="0"
                max="120"
                value={minutes}
                onChange={(e) => setMinutes(Math.max(0, Number(e.target.value)))}
                className="w-20 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-center font-bold outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
              <span className="text-sm font-semibold text-gray-500">min</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              {minutes === 0 ? t('Minuteur désactivé', 'Timer disabled') : t(`Verrouillage par PIN après ${minutes} minutes d'inactivité`, `PIN lock after ${minutes} minutes of inactivity`)}
            </p>
          </div>

          {timerFeedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                timerFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
              }`}
            >
              {timerFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{timerFeedback.msg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSaveTimer}
            disabled={savingTimer || !currentUser}
            className="w-full py-3 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {savingTimer ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('Enregistrement...', 'Saving...')}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t('Enregistrer le minuteur', 'Save timer')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export { FollowupPinTab };
