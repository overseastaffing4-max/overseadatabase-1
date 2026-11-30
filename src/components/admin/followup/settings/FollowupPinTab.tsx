// src/components/admin/followup/settings/FollowupPinTab.tsx
import React, { useState, useEffect } from 'react';
import {
  Clock,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { followupInactivityService } from '../../../../services/followupInactivityService';
import { siteService } from '../../../../services/siteService';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';

export default function FollowupPinTab() {
  const { t } = useFollowupLanguage();
  useLanguageSync();

  // Récupérer l'email et le rôle depuis la session
  const session = JSON.parse(
    sessionStorage.getItem('followup_settings_session') ||
    sessionStorage.getItem('super_admin_session') ||
    sessionStorage.getItem('project_session') ||
    '{}'
  );
  const currentEmail = (session?.nameUser || session?.email || '').trim();
  const currentRole = (session?.role || '').toLowerCase().trim();

  // Détection du poste principal / super administrateur
  const isPrincipal =
    ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'].includes(currentRole) ||
    ['mikethompson@overseastaffingsolutions.com', 'rodney@overseastaffingsolutions.com'].includes(
      currentEmail.toLowerCase()
    );

  // États pour le minuteur d'inactivité
  const [minutes, setMinutes] = useState<number>(5);
  const [loadingTimer, setLoadingTimer] = useState(true);
  const [savingTimer, setSavingTimer] = useState(false);
  const [timerFeedback, setTimerFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // États pour la gestion du PIN (Poste principal uniquement)
  const [currentPin, setCurrentPin] = useState<string>('••••');
  const [showCurrentPin, setShowCurrentPin] = useState<boolean>(false);
  const [loadingPin, setLoadingPin] = useState<boolean>(false);
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [showNewPin, setShowNewPin] = useState<boolean>(false);
  const [savingPin, setSavingPin] = useState<boolean>(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const loadTimer = async () => {
    setLoadingTimer(true);
    const m = await followupInactivityService.getMinutes(currentEmail);
    setMinutes(m);
    setLoadingTimer(false);
  };

  const loadPin = async () => {
    if (!isPrincipal) return;
    setLoadingPin(true);
    try {
      const pin = await siteService.getFollowupPin();
      setCurrentPin(pin || '0000');
    } catch (e) {
      console.warn('Erreur chargement followup_pin:', e);
    } finally {
      setLoadingPin(false);
    }
  };

  useEffect(() => {
    loadTimer();
    if (isPrincipal) {
      loadPin();
    }
  }, [isPrincipal]);

  const handleSaveTimer = async () => {
    if (!currentEmail) {
      setTimerFeedback({ type: 'error', msg: 'Invalid session.' });
      return;
    }
    setSavingTimer(true);
    setTimerFeedback(null);
    const ok = await followupInactivityService.setMinutes(currentEmail, minutes);
    if (ok) {
      setTimerFeedback({ type: 'success', msg: `Timer saved: ${minutes} min for ${currentEmail}.` });
      try {
        localStorage.setItem('followup_inactivity_timer', String(minutes));
      } catch {}
    } else {
      setTimerFeedback({ type: 'error', msg: 'Error while saving.' });
    }
    setSavingTimer(false);
    setTimeout(() => setTimerFeedback(null), 5000);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);

    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanNew) {
      setPinFeedback({ type: 'error', msg: 'Please enter a new PIN code.' });
      return;
    }

    if (cleanNew.length < 4) {
      setPinFeedback({ type: 'error', msg: 'PIN code must be at least 4 characters or digits.' });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setPinFeedback({ type: 'error', msg: 'The two PIN codes do not match.' });
      return;
    }

    setSavingPin(true);
    try {
      const result = await siteService.updateFollowupPin(cleanNew, currentEmail);
      if (result.success) {
        setPinFeedback({ type: 'success', msg: 'Follow-up PIN code updated successfully.' });
        setNewPin('');
        setConfirmPin('');
        setCurrentPin(cleanNew);
      } else {
        setPinFeedback({ type: 'error', msg: result.error || 'Error while updating PIN code.' });
      }
    } catch (err: any) {
      setPinFeedback({ type: 'error', msg: err?.message || 'Connection error.' });
    } finally {
      setSavingPin(false);
      setTimeout(() => setPinFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Lock className="w-6 h-6 text-[#FC9905]" />
            <span>{t('Sécurité & Code PIN', 'Security & PIN Code')}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t('Gestion du code d\'accès Follow-up et configuration du minuteur d\'inactivité', 'Follow-up access code management and inactivity timer configuration')}
          </p>
        </div>
        <button
          onClick={() => {
            loadTimer();
            if (isPrincipal) loadPin();
          }}
          disabled={loadingTimer || loadingPin}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingTimer || loadingPin ? 'animate-spin text-[#FC9905]' : ''}`} />
          {t('Actualiser', 'Refresh')}
        </button>
      </div>

      {/* Card user info */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-[#110195]/5 to-[#FC9905]/10 border border-[#110195]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs text-gray-500 mb-0.5">{t('Compte connecté', 'Connected Account')}</div>
          <div className="text-sm font-bold text-[#110195] dark:text-white truncate">
            {currentEmail || t('Session active', 'Active session')}
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 self-start sm:self-auto">
          <ShieldCheck className={`w-3.5 h-3.5 ${isPrincipal ? 'text-[#FC9905]' : 'text-blue-500'}`} />
          <span>{isPrincipal ? t('Admin Principal (Accès PIN Complet)', 'Principal Admin (Full PIN Access)') : t('Opérateur (Minuteur Personnel)', 'Operator (Personal Timer)')}</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 1. CARTE PIN FOLLOW-UP (RÉSERVÉE AU POSTE PRINCIPAL)        */}
      {/* ============================================================ */}
      {isPrincipal && (
        <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
            <div className="w-9 h-9 rounded-xl bg-[#110195]/10 dark:bg-white/10 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                {t('Code PIN d\'accès Follow-up', 'Follow-up Access PIN Code')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('Code requis pour accéder à l\'interface générale Follow-up (/followup)', 'Required code to access the general Follow-up interface (/followup)')}
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePin} className="space-y-5">
            {/* Current PIN */}
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block">
                  {t('Code PIN Actuellement Configuré', 'Currently Configured PIN')}
                </span>
                <span className="text-lg font-mono font-bold tracking-widest text-gray-900 dark:text-white">
                  {loadingPin ? '...' : showCurrentPin ? currentPin : '••••••••'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCurrentPin(!showCurrentPin)}
                className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 transition-colors cursor-pointer"
                title={showCurrentPin ? t('Masquer le PIN', 'Hide PIN') : t('Afficher le PIN', 'Show PIN')}
              >
                {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* New PIN + Confirmation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  {t('Nouveau Code PIN', 'New PIN Code')}
                </label>
                <div className="relative">
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder={t('Min. 4 chiffres ou lettres', 'Min. 4 digits or letters')}
                    maxLength={10}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-mono tracking-wider outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin(!showNewPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  >
                    {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  {t('Confirmer le Nouveau Code PIN', 'Confirm New PIN Code')}
                </label>
                <input
                  type={showNewPin ? 'text' : 'password'}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder={t('Répéter le code', 'Repeat code')}
                  maxLength={10}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-mono tracking-wider outline-none focus:ring-2 focus:ring-[#FC9905]"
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
              disabled={savingPin || !newPin.trim() || !confirmPin.trim()}
              className="w-full py-3 px-5 bg-[#110195] hover:bg-[#0d017a] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {savingPin ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('Mise à jour du PIN...', 'Updating PIN...')}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-[#FC9905]" />
                  <span>{t('Enregistrer le nouveau code PIN', 'Save new PIN code')}</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. INACTIVITY TIMER CARD (VISIBLE FOR ALL)                   */}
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
            disabled={savingTimer || !currentEmail}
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
