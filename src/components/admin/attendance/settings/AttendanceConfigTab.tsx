// src/components/admin/attendance/settings/AttendanceConfigTab.tsx
import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, Loader2, AlertCircle, Save, CheckCircle2 } from 'lucide-react';
import { siteService } from '../../../../services/siteService';
import { auditService } from '../../../../services/auditService';
import InactivitySettingsCard from '../../../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../../../hooks/useInactivityTimer';

interface AttendanceConfigTabProps {
  adminName: string;
}

export default function AttendanceConfigTab({ adminName }: AttendanceConfigTabProps) {
  const [currentPin, setCurrentPin] = useState('0000');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const pin = await siteService.getAttendancePin();
        setCurrentPin(pin || '0000');
      } catch (err) {
        console.error('Error loading attendance PIN:', err);
      }
    };
    load();
  }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanNew = newPin.trim().replace(/[^0-9]/g, '');
    const cleanConfirm = confirmPin.trim().replace(/[^0-9]/g, '');

    if (!cleanNew || cleanNew.length < 4) {
      setFeedback({ type: 'error', message: 'Le PIN doit contenir au moins 4 chiffres.' });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setFeedback({ type: 'error', message: 'Les deux PIN ne correspondent pas.' });
      return;
    }

    setSaving(true);
    try {
      const result = await siteService.updateAttendancePin(cleanNew, adminName);

      if (result?.success !== false) {
        setCurrentPin(cleanNew);
        setNewPin('');
        setConfirmPin('');
        setFeedback({ type: 'success', message: 'Code PIN Attendance mis à jour avec succès.' });

        try {
          await auditService.log(adminName, 'update_attendance_pin', {
            action: 'Modification du PIN Attendance',
            timestamp: new Date().toISOString(),
          });
        } catch {}
      } else {
        setFeedback({ type: 'error', message: result?.error || 'Erreur lors de la mise à jour.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Erreur.' });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 max-w-3xl">
      {/* Attendance Module PIN Card */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />

        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#FC9905]" />
            <div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Code PIN du module Attendance
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Protège l'accès à la feuille de présence (<code className="text-[#110195] dark:text-[#FC9905]">/attendance</code>)
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Actif</span>
          </span>
        </div>

        {/* Current PIN */}
        <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-800 mb-6 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400 block">
              Code PIN actuellement configuré
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono text-xl font-bold tracking-widest text-[#110195] dark:text-[#FC9905]">
                {showCurrentPin ? currentPin : '••••'}
              </span>
              <button
                type="button"
                onClick={() => setShowCurrentPin(!showCurrentPin)}
                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded cursor-pointer"
                aria-label={showCurrentPin ? 'Masquer le PIN' : 'Afficher le PIN'}
              >
                {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-gray-400 block">Source</span>
            <span className="text-xs font-mono font-semibold text-gray-700 dark:text-gray-300">
              site.attendance_pin
            </span>
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`p-4 rounded-2xl mb-6 text-xs font-medium border flex items-start gap-3 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <p className="font-semibold flex-1">{feedback.message}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSavePin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Nouveau Code PIN (4 à 6 chiffres)
            </label>
            <div className="relative">
              <input
                type={showNewPin ? 'text' : 'password'}
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="Ex: 1234"
                maxLength={6}
                className="w-full pl-4 pr-12 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
              <button
                type="button"
                onClick={() => setShowNewPin(!showNewPin)}
                className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label={showNewPin ? 'Masquer' : 'Afficher'}
              >
                {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Confirmer le Nouveau Code PIN
            </label>
            <input
              type={showNewPin ? 'text' : 'password'}
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="Confirmez le nouveau PIN"
              maxLength={6}
              className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
            />
          </div>

          <button
            type="submit"
            disabled={saving || newPin.trim().length < 4}
            className="w-full py-3.5 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enregistrement...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Enregistrer le nouveau code PIN</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Inactivity Timer for Attendance */}
      <InactivitySettingsCard
        storageKey={INACTIVITY_STORAGE_KEYS.ATTENDANCE}
        moduleName="Feuille de Présence (/attendance)"
        defaultMinutes={5}
      />
    </div>
  );
}
