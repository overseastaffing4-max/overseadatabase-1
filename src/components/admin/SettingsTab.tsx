// src/components/admin/SettingsTab.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  KeyRound, 
  Lock, 
  ShieldCheck, 
  Check, 
  Copy, 
  AlertCircle, 
  CheckCircle2, 
  RefreshCw, 
  Eye, 
  EyeOff, 
  Database, 
  MapPin, 
  LogOut,
  Info,
  Sliders,
  Terminal,
  Clock
} from 'lucide-react';
import { siteService, SiteConfig } from '../../services/siteService';
import InactivitySettingsCard from '../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../hooks/useInactivityTimer';

interface SettingsTabProps {
  currentAdminEmail?: string;
}

export default function SettingsTab({ currentAdminEmail }: SettingsTabProps) {
  // PIN states
  const [currentPin, setCurrentPin] = useState<string>('0000');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [loadingPin, setLoadingPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Project PIN states
  const [currentProjectPin, setCurrentProjectPin] = useState<string>('0000');
  const [showCurrentProjectPin, setShowCurrentProjectPin] = useState(false);
  const [newProjectPin, setNewProjectPin] = useState('');
  const [confirmProjectPin, setConfirmProjectPin] = useState('');
  const [showNewProjectPin, setShowNewProjectPin] = useState(false);
  const [savingProjectPin, setSavingProjectPin] = useState(false);
  const [projectPinFeedback, setProjectPinFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form Application PIN states (site.form_pin)
  const [currentFormPin, setCurrentFormPin] = useState<string>('0000');
  const [showCurrentFormPin, setShowCurrentFormPin] = useState(false);
  const [newFormPin, setNewFormPin] = useState('');
  const [confirmFormPin, setConfirmFormPin] = useState('');
  const [showNewFormPin, setShowNewFormPin] = useState(false);
  const [savingFormPin, setSavingFormPin] = useState(false);
  const [formPinFeedback, setFormPinFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Site info state
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [loadingSite, setLoadingSite] = useState(true);

  // Session state
  const [sessionUnlocked, setSessionUnlocked] = useState(false);
  const [projectSessionUnlocked, setProjectSessionUnlocked] = useState(false);

  // Load PIN and Site Config
  const loadData = async () => {
    setLoadingPin(true);
    setLoadingSite(true);
    try {
      const [pin, projPin, formPin, site] = await Promise.all([
        siteService.getAttendancePin(),
        siteService.getProjectPin(),
        siteService.getFormPin(),
        siteService.getSiteConfig()
      ]);
      setCurrentPin(pin);
      setCurrentProjectPin(projPin);
      setCurrentFormPin(formPin);
      setSiteConfig(site);
    } catch (err) {
      console.warn('Erreur chargement données paramètres:', err);
    } finally {
      setLoadingPin(false);
      setLoadingSite(false);
      setSessionUnlocked(sessionStorage.getItem('attendance_pin_verified') === 'true');
      setProjectSessionUnlocked(sessionStorage.getItem('project_page_pin_verified') === 'true');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);

    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanNew) {
      setPinFeedback({ type: 'error', message: 'Veuillez saisir un nouveau code PIN.' });
      return;
    }

    if (cleanNew.length < 4) {
      setPinFeedback({ type: 'error', message: 'Le code PIN doit contenir au moins 4 chiffres ou caractères.' });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setPinFeedback({ type: 'error', message: 'Les deux codes PIN saisis ne correspondent pas.' });
      return;
    }

    setSavingPin(true);
    try {
      const result = await siteService.updateAttendancePin(cleanNew, currentAdminEmail);
      if (result.success) {
        setCurrentPin(cleanNew);
        setNewPin('');
        setConfirmPin('');
        // Marquer également la session courante comme déverrouillée avec le nouveau PIN
        sessionStorage.setItem('attendance_pin_verified', 'true');
        setSessionUnlocked(true);

        const msg = result.warning 
          ? `Code PIN enregistré avec succès ! (${result.warning})`
          : 'Le code PIN a été mis à jour avec succès dans Supabase et en cache.';
        setPinFeedback({ type: 'success', message: msg });
      } else {
        setPinFeedback({ type: 'error', message: result.error || 'Erreur lors de la mise à jour du code PIN.' });
      }
    } catch (err: any) {
      setPinFeedback({ type: 'error', message: err?.message || 'Erreur inattendue lors de la sauvegarde.' });
    } finally {
      setSavingPin(false);
    }
  };

  const handleResetSession = () => {
    sessionStorage.removeItem('attendance_pin_verified');
    setSessionUnlocked(false);
    setPinFeedback({
      type: 'success',
      message: 'La session a été reverrouillée. Le code PIN sera à nouveau exigé pour afficher la feuille de présence.'
    });
  };

  const handleSaveProjectPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectPinFeedback(null);

    const cleanNew = newProjectPin.trim();
    const cleanConfirm = confirmProjectPin.trim();

    if (!cleanNew) {
      setProjectPinFeedback({ type: 'error', message: 'Veuillez saisir un nouveau code PIN.' });
      return;
    }

    if (cleanNew.length < 4) {
      setProjectPinFeedback({ type: 'error', message: 'Le code PIN doit contenir au moins 4 chiffres ou caractères.' });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setProjectPinFeedback({ type: 'error', message: 'Les deux codes PIN saisis ne correspondent pas.' });
      return;
    }

    setSavingProjectPin(true);
    try {
      const result = await siteService.updateProjectPin(cleanNew, currentAdminEmail);
      if (result.success) {
        setCurrentProjectPin(cleanNew);
        setNewProjectPin('');
        setConfirmProjectPin('');
        sessionStorage.setItem('project_page_pin_verified', 'true');
        setProjectSessionUnlocked(true);

        const msg = result.warning 
          ? `Code PIN de projet enregistré avec succès ! (${result.warning})`
          : 'Le code PIN a été mis à jour avec succès dans Supabase et en cache.';
        setProjectPinFeedback({ type: 'success', message: msg });
      } else {
        setProjectPinFeedback({ type: 'error', message: result.error || 'Erreur lors de la mise à jour du code PIN.' });
      }
    } catch (err: any) {
      setProjectPinFeedback({ type: 'error', message: err?.message || 'Erreur inattendue lors de la sauvegarde.' });
    } finally {
      setSavingProjectPin(false);
    }
  };

  const handleResetProjectSession = () => {
    sessionStorage.removeItem('project_page_pin_verified');
    setProjectSessionUnlocked(false);
    setProjectPinFeedback({
      type: 'success',
      message: 'La session a été reverrouillée. Le code PIN sera à nouveau exigé pour afficher les projets.'
    });
  };

  const handleSaveFormPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormPinFeedback(null);

    const cleanNew = newFormPin.trim();
    const cleanConfirm = confirmFormPin.trim();

    if (!cleanNew) {
      setFormPinFeedback({ type: 'error', message: 'Veuillez saisir un nouveau code PIN.' });
      return;
    }

    if (cleanNew.length < 4) {
      setFormPinFeedback({ type: 'error', message: 'Le code PIN doit contenir au moins 4 chiffres ou caractères.' });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setFormPinFeedback({ type: 'error', message: 'Les deux codes PIN saisis ne correspondent pas.' });
      return;
    }

    setSavingFormPin(true);
    try {
      const result = await siteService.updateFormPin(cleanNew, currentAdminEmail);
      if (result.success) {
        setCurrentFormPin(cleanNew);
        setNewFormPin('');
        setConfirmFormPin('');

        const msg = result.warning 
          ? `Code PIN de formulaire enregistré avec succès ! (${result.warning})`
          : 'Le code PIN du formulaire de candidature a été mis à jour avec succès dans Supabase et en cache.';
        setFormPinFeedback({ type: 'success', message: msg });
      } else {
        setFormPinFeedback({ type: 'error', message: result.error || 'Erreur lors de la mise à jour du code PIN.' });
      }
    } catch (err: any) {
      setFormPinFeedback({ type: 'error', message: err?.message || 'Erreur inattendue lors de la sauvegarde.' });
    } finally {
      setSavingFormPin(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#FC9905] text-white flex items-center justify-center shadow-md shadow-indigo-950/20 shrink-0">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <span>Paramètres & Sécurité</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#110195] dark:text-blue-300 font-bold font-sans">
                site.attendance_pin
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
              Gérez la protection par code PIN de la feuille de présence des agents (<code className="text-xs text-[#FC9905]">/attendance</code>) et consultez les paramètres du call center.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loadingPin || loadingSite}
          className="self-start md:self-auto px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          title="Actualiser les paramètres"
        >
          <RefreshCw className={`w-4 h-4 text-[#FC9905] ${loadingPin || loadingSite ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Main Settings Grid */}
      <div className="max-w-3xl mx-auto space-y-6">
        {/* PIN Management Forms */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />

            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-[#FC9905]" />
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                  Code PIN de la Feuille de Présence
                </h3>
              </div>
              <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Actif</span>
              </span>
            </div>

            {/* Current PIN Display */}
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-800 mb-6 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400 block">
                  Code PIN Actuellement Configuré
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-xl font-bold tracking-widest text-[#110195] dark:text-[#FC9905]">
                    {showCurrentPin ? currentPin : '••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCurrentPin(!showCurrentPin)}
                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded cursor-pointer"
                    title={showCurrentPin ? 'Masquer' : 'Afficher'}
                  >
                    {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-gray-400 block">Source</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  site.attendance_pin
                </span>
              </div>
            </div>

            {/* Feedback Alert */}
            <AnimatePresence>
              {pinFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 rounded-2xl mb-6 text-xs font-medium border flex items-start gap-3 ${
                    pinFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {pinFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className="font-semibold">{pinFeedback.message}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Change PIN Form */}
            <form onSubmit={handleSavePin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Nouveau Code PIN
                </label>
                <div className="relative">
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Ex: 1234 ou 8765"
                    maxLength={10}
                    className="w-full pl-4 pr-12 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin(!showNewPin)}
                    className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                  >
                    {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Recommandé : 4 à 8 chiffres (facile à mémoriser pour les superviseurs).
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Confirmer le Nouveau Code PIN
                </label>
                <input
                  type={showNewPin ? 'text' : 'password'}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Confirmez le nouveau PIN"
                  maxLength={10}
                  className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={savingPin || !newPin.trim()}
                  className="flex-1 py-3.5 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingPin ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Enregistrer le nouveau code PIN</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Session Management */}
            <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                  État de votre session actuelle
                </span>
                <span className="text-[11px] text-gray-400 block">
                  {sessionUnlocked
                    ? 'Session déverrouillée (accès ouvert sans ressaisie du PIN sur ce navigateur).'
                    : 'Session verrouillée (le PIN sera demandé à la prochaine visite).'}
                </span>
              </div>

              {sessionUnlocked && (
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Verrouiller ma session</span>
                </button>
              )}
            </div>
          </div>

          {/* INACTIVITY AUTO-LOCK SETTING FOR ATTENDANCE */}
          <InactivitySettingsCard
            storageKey={INACTIVITY_STORAGE_KEYS.ATTENDANCE}
            moduleName="Feuille de Présence (/attendance)"
            defaultMinutes={5}
          />

          {/* PROJECT PIN BLOCK */}
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FC9905] to-[#110195]" />

            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-[#FC9905]" />
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                  Code PIN de l'Annuaire Projets
                </h3>
              </div>
              <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Actif</span>
              </span>
            </div>

            {/* Current Project PIN Display */}
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-800 mb-6 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400 block">
                  Code PIN Actuellement Configuré
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-xl font-bold tracking-widest text-[#110195] dark:text-[#FC9905]">
                    {showCurrentProjectPin ? currentProjectPin : '••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCurrentProjectPin(!showCurrentProjectPin)}
                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded cursor-pointer"
                    title={showCurrentProjectPin ? 'Masquer' : 'Afficher'}
                  >
                    {showCurrentProjectPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-gray-400 block">Source</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  site.project_pin
                </span>
              </div>
            </div>

            {/* Feedback Alert for Project PIN */}
            <AnimatePresence>
              {projectPinFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 rounded-2xl mb-6 text-xs font-medium border flex items-start gap-3 ${
                    projectPinFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {projectPinFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className="font-semibold">{projectPinFeedback.message}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Change Project PIN Form */}
            <form onSubmit={handleSaveProjectPin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Nouveau Code PIN
                </label>
                <div className="relative">
                  <input
                    type={showNewProjectPin ? 'text' : 'password'}
                    value={newProjectPin}
                    onChange={(e) => setNewProjectPin(e.target.value)}
                    placeholder="Ex: 1234 ou 8765"
                    maxLength={10}
                    className="w-full pl-4 pr-12 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewProjectPin(!showNewProjectPin)}
                    className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                  >
                    {showNewProjectPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Confirmer le Nouveau Code PIN
                </label>
                <input
                  type={showNewProjectPin ? 'text' : 'password'}
                  value={confirmProjectPin}
                  onChange={(e) => setConfirmProjectPin(e.target.value)}
                  placeholder="Confirmez le nouveau PIN"
                  maxLength={10}
                  className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={savingProjectPin || !newProjectPin.trim()}
                  className="flex-1 py-3.5 px-5 bg-[#110195] hover:bg-[#0a0068] text-white font-bold rounded-xl text-sm shadow-md shadow-indigo-950/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingProjectPin ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Enregistrer le nouveau code PIN</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Session Management */}
            <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                  État de votre session actuelle
                </span>
                <span className="text-[11px] text-gray-400 block">
                  {projectSessionUnlocked
                    ? 'Session déverrouillée (accès ouvert aux projets).'
                    : 'Session verrouillée.'}
                </span>
              </div>

              {projectSessionUnlocked && (
                <button
                  type="button"
                  onClick={handleResetProjectSession}
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Verrouiller ma session</span>
                </button>
              )}
            </div>
          </div>

          {/* Form Application PIN Management Card */}
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-[#FC9905]" />
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                  Code PIN du Formulaire de Recrutement (Application)
                </h3>
              </div>
              <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-[#110195] dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Infranchissable</span>
              </span>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
              Ce code PIN est obligatoirement requis pour débloquer le bouton de soumission de candidature. Il est validé côté client et vérifié strictement côté serveur (<code className="text-[#110195] dark:text-[#FC9905]">site.form_pin</code>).
            </p>

            {/* Current Form PIN Display */}
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-800 mb-6 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400 block">
                  Code PIN Actuel du Formulaire
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-xl font-bold tracking-widest text-[#110195] dark:text-[#FC9905]">
                    {showCurrentFormPin ? currentFormPin : '••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCurrentFormPin(!showCurrentFormPin)}
                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded cursor-pointer"
                    title={showCurrentFormPin ? 'Masquer' : 'Afficher'}
                  >
                    {showCurrentFormPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-gray-400 block">Source</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  site.form_pin
                </span>
              </div>
            </div>

            {/* Feedback Alert for Form PIN */}
            <AnimatePresence>
              {formPinFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 rounded-2xl mb-6 text-xs font-medium border flex items-start gap-3 ${
                    formPinFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {formPinFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className="font-semibold">{formPinFeedback.message}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Change Form PIN Form */}
            <form onSubmit={handleSaveFormPin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Nouveau Code PIN du Formulaire
                </label>
                <div className="relative">
                  <input
                    type={showNewFormPin ? 'text' : 'password'}
                    value={newFormPin}
                    onChange={(e) => setNewFormPin(e.target.value)}
                    placeholder="Ex: 1234 ou 8765"
                    maxLength={10}
                    className="w-full pl-4 pr-12 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewFormPin(!showNewFormPin)}
                    className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                  >
                    {showNewFormPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Confirmer le Nouveau Code PIN
                </label>
                <input
                  type={showNewFormPin ? 'text' : 'password'}
                  value={confirmFormPin}
                  onChange={(e) => setConfirmFormPin(e.target.value)}
                  placeholder="Confirmez le nouveau PIN"
                  maxLength={10}
                  className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={savingFormPin || !newFormPin.trim()}
                  className="flex-1 py-3.5 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingFormPin ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Enregistrer le nouveau code PIN du formulaire</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
