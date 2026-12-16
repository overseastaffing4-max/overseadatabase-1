// src/components/admin/SettingsTab.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  KeyRound,
  Lock,
  ShieldCheck,
  Check,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { siteService, SiteConfig } from '../../services/siteService';

interface SettingsTabProps {
  currentAdminEmail?: string;
}

export default function SettingsTab({ currentAdminEmail }: SettingsTabProps) {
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

  // Load PIN and Site Config
  const loadData = async () => {
    setLoadingSite(true);
    try {
      const [formPin, site] = await Promise.all([
        siteService.getFormPin(),
        siteService.getSiteConfig()
      ]);
      setCurrentFormPin(formPin);
      setSiteConfig(site);
    } catch (err) {
      console.warn('Erreur chargement données paramètres:', err);
    } finally {
      setLoadingSite(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
                site.form_pin
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
              Gérez le code PIN de soumission du formulaire public et les paramètres de sécurité du site.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loadingSite}
          className="self-start md:self-auto px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          title="Actualiser les paramètres"
        >
          <RefreshCw className={`w-4 h-4 text-[#FC9905] ${loadingSite ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Main Settings Grid */}
      <div className="max-w-3xl mx-auto space-y-6">
        {/* PIN Management Forms */}
        <div className="space-y-6">
          {/* Informative card: Attendance PIN moved to /attendance/settings */}
          <div className="p-6 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-center">
            <ShieldCheck className="w-8 h-8 text-[#110195] dark:text-[#FC9905] mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-2">
              Réglage Attendance déplacé
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-4">
              Le code PIN Attendance est maintenant géré dans <code className="font-mono text-[#110195] dark:text-[#FC9905]">/attendance/settings</code>.
            </p>
            <Link
              to="/attendance/settings"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#110195] hover:bg-[#0d017a] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Aller à Attendance Settings
            </Link>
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
