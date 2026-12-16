// src/components/admin/settings/PinTab.tsx
import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, Edit, KeyRound, ShieldCheck, RefreshCw, CheckCircle } from 'lucide-react';
import { SitePins, PinTypeKey } from '../../../types/registerSettings';
import { settingsService } from '../../../services/settingsService';
import PinEditModal from './PinEditModal';
import { useLanguage } from '../../../LanguageContext';
import InactivitySettingsCard from '../../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../../hooks/useInactivityTimer';

interface PinTabProps {
  adminEmail?: string;
}

export default function PinTab({ adminEmail }: PinTabProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [pins, setPins] = useState<SitePins>({
    register_pin: '••••',
    form_pin: '••••',
  });
  const [showPins, setShowPins] = useState<Record<PinTypeKey, boolean>>({
    register_pin: false,
    form_pin: false,
  });
  const [editingPin, setEditingPin] = useState<PinTypeKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchPins = async () => {
    setLoading(true);
    try {
      const data = await settingsService.getPins();
      setPins(data);
    } catch (e) {
      console.warn('Erreur chargement PINs:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPins();
  }, []);

  const toggleShow = (key: PinTypeKey) => {
    setShowPins((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleEditSuccess = () => {
    setEditingPin(null);
    fetchPins();
    setToastMessage('Code PIN mis à jour avec succès');
    setTimeout(() => setToastMessage(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-sm font-semibold shadow-xs">
          <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Lock className="w-6 h-6 text-[#FC9905]" />
            <span>{isFr ? 'Configuration des Codes PIN' : 'PIN Code Configuration'}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {isFr ? "Gérez les codes d'accès sécurisés pour les différents modules de l'application" : 'Manage secure access PIN codes for various application modules'}
          </p>
        </div>

        <button
          onClick={fetchPins}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          <span>{isFr ? 'Actualiser' : 'Refresh'}</span>
        </button>
      </div>

      {/* PIN List */}
      <div className="grid grid-cols-1 gap-4">
        {/* Unified Register PIN info card */}
        <div className="p-5 bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-[#FC9905] rounded-xl shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {isFr ? 'Register PIN (Accès Employés)' : 'Register PIN (Employee Access)'}
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-md">
                  project_credentials
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {isFr
                  ? "L'accès à /admin/register et à ses paramètres est désormais protégé par les codes PIN individuels de l'équipe (table project_credentials). Rendez-vous dans l'onglet Identifiants Admin des paramètres Projets pour gérer les membres et leurs PINs."
                  : 'Access to /admin/register and its settings is secured by individual team PINs (project_credentials). Go to the Admin Credentials tab in Project Settings to manage members and PINs.'}
              </p>
            </div>
          </div>
        </div>

        {/* Public Form PIN Card */}
        {(() => {
          const rawValue = pins.form_pin || '••••';
          const isVisible = showPins.form_pin;

          return (
            <div className="p-5 bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-sm hover:border-[#FC9905]/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="p-3 bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-[#FC9905] rounded-xl shrink-0 mt-0.5">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {isFr ? 'Form PIN (Candidature)' : 'Form PIN (Applications)'}
                    </h3>
                    <span className="px-2 py-0.5 text-[10px] font-mono bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-md">
                      /form & /formmedical
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {isFr ? 'Code de sécurité requis pour soumettre un formulaire de candidature (/form)' : 'Security code required to submit application forms (/form)'}
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">{isFr ? 'PIN actuel :' : 'Current PIN:'}</span>
                    <div className="font-mono text-base font-bold text-[#110195] dark:text-[#FC9905] bg-gray-50 dark:bg-gray-900/80 px-3.5 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-800 tracking-[0.2em]">
                      {isVisible ? rawValue : '••••••'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => toggleShow('form_pin')}
                  className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title={isVisible ? (isFr ? 'Masquer' : 'Hide') : (isFr ? 'Afficher' : 'Show')}
                >
                  {isVisible ? <EyeOff className="w-4 h-4 text-gray-500" /> : <Eye className="w-4 h-4 text-gray-500" />}
                  <span>{isVisible ? (isFr ? 'Masquer' : 'Hide') : (isFr ? 'Afficher' : 'Show')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingPin('form_pin')}
                  className="px-3.5 py-2 rounded-xl bg-[#FC9905]/10 hover:bg-[#FC9905]/20 text-[#FC9905] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-[#FC9905]/30"
                >
                  <Edit className="w-4 h-4" />
                  <span>{isFr ? 'Modifier' : 'Edit'}</span>
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Auto-Lock Inactivity Configuration for Register */}
      <InactivitySettingsCard
        storageKey={INACTIVITY_STORAGE_KEYS.REGISTER}
        moduleName={isFr ? 'Employee Register (/admin/register)' : 'Employee Register (/admin/register)'}
        defaultMinutes={5}
      />

      {/* Notice info banner */}
      <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 rounded-2xl flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
        <ShieldCheck className="w-5 h-5 text-[#110195] dark:text-[#FC9905] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block mb-0.5">Note de sécurité & Audit :</span>
          Toute modification de code PIN est enregistrée de manière immuable dans l'historique (<span className="font-semibold">register_history</span>) avec la date, l'adresse IP et l'identifiant administrateur.
        </div>
      </div>

      {/* Edit Modal */}
      {editingPin && (
        <PinEditModal
          pinKey={editingPin}
          currentValue={pins[editingPin] || ''}
          adminEmail={adminEmail}
          onClose={() => setEditingPin(null)}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
}
