// src/components/common/InactivitySettingsCard.tsx
import React, { useState, useEffect } from 'react';
import { Timer, Clock, ShieldCheck, CheckCircle2, AlertTriangle, Zap } from 'lucide-react';
import { useLanguage } from '../../LanguageContext';
import {
  getInactivityMinutes,
  setInactivityMinutes,
} from '../../hooks/useInactivityTimer';

export interface InactivitySettingsCardProps {
  storageKey: string;
  moduleName?: string;
  defaultMinutes?: number;
}

const PRESET_OPTIONS: { value: number | 'never'; labelFr: string; labelEn: string; recommended?: boolean }[] = [
  { value: 1, labelFr: '1 minute', labelEn: '1 minute' },
  { value: 5, labelFr: '5 minutes', labelEn: '5 minutes', recommended: true },
  { value: 10, labelFr: '10 minutes', labelEn: '10 minutes' },
  { value: 15, labelFr: '15 minutes', labelEn: '15 minutes' },
  { value: 30, labelFr: '30 minutes', labelEn: '30 minutes' },
  { value: 'never', labelFr: 'Désactivé', labelEn: 'Disabled' },
];

export default function InactivitySettingsCard({
  storageKey,
  moduleName,
  defaultMinutes = 5,
}: InactivitySettingsCardProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [currentValue, setCurrentValue] = useState<number | 'never'>(() => {
    const min = getInactivityMinutes(storageKey, defaultMinutes);
    return min === 0 ? 'never' : min;
  });

  const [customInput, setCustomInput] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    const handleChanged = (e: any) => {
      if (!e.detail || e.detail.storageKey === storageKey) {
        const min = getInactivityMinutes(storageKey, defaultMinutes);
        setCurrentValue(min === 0 ? 'never' : min);
      }
    };
    window.addEventListener('inactivity_settings_changed', handleChanged);
    return () => window.removeEventListener('inactivity_settings_changed', handleChanged);
  }, [storageKey, defaultMinutes]);

  const handleSelectPreset = (val: number | 'never') => {
    setInactivityMinutes(storageKey, val);
    setCurrentValue(val);
    setCustomInput('');
    const label = val === 'never' ? (isFr ? 'Désactivé' : 'Disabled') : `${val} min`;
    setSavedToast(
      isFr
        ? `Verrouillage automatique configuré sur : ${label}`
        : `Auto-lock configured to: ${label}`
    );
    setTimeout(() => setSavedToast(null), 3500);
  };

  const handleCustomSubmit = () => {
    const parsed = parseInt(customInput.trim(), 10);
    if (isNaN(parsed) || parsed <= 0) return;

    setInactivityMinutes(storageKey, parsed);
    setCurrentValue(parsed);
    setSavedToast(
      isFr
        ? `Verrouillage automatique configuré manuellement sur : ${parsed} min`
        : `Auto-lock manually configured to: ${parsed} min`
    );
    setTimeout(() => setSavedToast(null), 3500);
  };

  const isEnabled = currentValue !== 'never' && currentValue > 0;
  const isCustomValue = typeof currentValue === 'number' && !PRESET_OPTIONS.some(p => p.value === currentValue);

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-5 sm:p-6 transition-all">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-start gap-3.5">
          <div className="p-3 bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-[#FC9905] rounded-xl shrink-0 shadow-md shadow-indigo-900/10">
            <Timer className="w-5 h-5 text-[#FC9905]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {isFr ? "Verrouillage Automatique d'Inactivité" : 'Inactivity Auto-Lock'}
              </h3>
              {moduleName && (
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#110195]/10 dark:bg-[#110195]/30 text-[#110195] dark:text-indigo-300 rounded-md">
                  {moduleName}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
              {isFr
                ? "Verrouille automatiquement la session après une période d'inactivité, précédé d'un compte à rebours d'avertissement de 30 secondes."
                : 'Automatically locks the session after inactivity, preceded by an interactive 30-second warning countdown.'}
            </p>
          </div>
        </div>

        {/* Current status pill */}
        <div className="self-start sm:self-auto shrink-0">
          {isEnabled ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{isFr ? `Actif (${currentValue} min)` : `Active (${currentValue} min)`}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>{isFr ? 'Désactivé' : 'Disabled'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Toast Feedback */}
      {savedToast && (
        <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Preset Buttons Grid */}
      <div className="mt-5">
        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-3">
          {isFr ? "Délai d'inactivité avant verrouillage :" : 'Inactivity timeout before auto-lock:'}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PRESET_OPTIONS.map((opt) => {
            const isSelected = currentValue === opt.value;
            const label = isFr ? opt.labelFr : opt.labelEn;

            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => handleSelectPreset(opt.value)}
                className={`
                  relative p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1
                  ${
                    isSelected
                      ? 'bg-[#110195] text-white border-[#110195] shadow-md shadow-indigo-900/20 ring-2 ring-[#FC9905]/40'
                      : 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-700/80 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-700'
                  }
                `}
              >
                {opt.recommended && (
                  <span
                    className={`
                      absolute -top-2 px-1.5 py-0.5 rounded-full text-[9px] font-bold tracking-tight uppercase shadow-xs
                      ${
                        isSelected
                          ? 'bg-[#FC9905] text-white'
                          : 'bg-[#FC9905]/20 text-[#FC9905] border border-[#FC9905]/30'
                      }
                    `}
                  >
                    {isFr ? 'Par défaut' : 'Default'}
                  </span>
                )}
                <Clock className={`w-4 h-4 ${isSelected ? 'text-[#FC9905]' : 'text-gray-400'}`} />
                <span className="text-xs font-bold">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Value Indicator Pill (if custom number selected) */}
        {isCustomValue && (
          <div className="mt-3 p-2.5 rounded-xl bg-[#110195]/10 dark:bg-blue-950/40 border border-[#110195]/30 dark:border-blue-800 text-xs text-[#110195] dark:text-blue-300 flex items-center justify-between">
            <span className="font-semibold">
              {isFr ? 'Valeur personnalisée active :' : 'Active custom value:'}
            </span>
            <span className="font-bold bg-[#110195] text-white px-2.5 py-0.5 rounded-lg font-mono">
              {currentValue} min
            </span>
          </div>
        )}

        {/* Manual Input Form */}
        <div className="mt-4 pt-3 border-t border-dashed border-gray-200 dark:border-gray-700/80">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCustomSubmit();
            }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 block">
                {isFr ? 'Saisir un délai personnalisé manuellement :' : 'Enter a custom timeout manually:'}
              </span>
              <span className="text-[11px] text-gray-400">
                {isFr ? 'Tapez directement le nombre de minutes souhaité' : 'Type the desired number of minutes'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-28 sm:w-32">
                <input
                  type="number"
                  min="1"
                  max="1440"
                  step="1"
                  placeholder={isFr ? "Ex: 7" : "Ex: 7"}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-full px-3 py-2 pr-10 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400 pointer-events-none">
                  min
                </span>
              </div>

              <button
                type="submit"
                disabled={!customInput || parseInt(customInput, 10) <= 0}
                className="px-4 py-2 rounded-xl bg-[#110195] hover:bg-[#2A17B8] text-white text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs"
              >
                {isFr ? 'Appliquer' : 'Apply'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Explanatory footer note */}
      <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            {isFr
              ? 'Toute interaction (souris, clavier, tactile) réinitialise instantanément le minuteur.'
              : 'Any interaction (mouse, keyboard, touch) instantly resets the timer.'}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-400">
          <Zap className="w-3.5 h-3.5 text-[#FC9905]" />
          <span>{isFr ? 'Protection instantanée' : 'Instant protection'}</span>
        </div>
      </div>
    </div>
  );
}
