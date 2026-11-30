// src/components/admin/settings/PinEditModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, X, KeyRound } from 'lucide-react';
import { PinTypeKey } from '../../../types/registerSettings';
import { settingsService } from '../../../services/settingsService';

interface PinEditModalProps {
  pinKey: PinTypeKey;
  currentValue: string;
  adminEmail?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const PIN_TITLES: Record<PinTypeKey, { name: string; description: string }> = {
  register_pin: {
    name: "Register PIN",
    description: "Code PIN requis pour accéder à la page d'enregistrement des employés (/admin/register).",
  },
  form_pin: {
    name: "Form PIN",
    description: "Code PIN de protection du formulaire de candidature (/form).",
  },
};

export function PinEditModal({
  pinKey,
  currentValue,
  adminEmail,
  onClose,
  onSuccess,
}: PinEditModalProps) {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [loading, onClose]);

  const pinMeta = PIN_TITLES[pinKey] || { name: pinKey, description: 'Code PIN de sécurité' };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPin = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanPin) {
      setError('Veuillez saisir un nouveau code PIN.');
      return;
    }

    if (cleanPin.length < 4) {
      setError('Le code PIN doit comporter au moins 4 chiffres.');
      return;
    }

    if (cleanPin !== cleanConfirm) {
      setError('Les deux codes PIN ne correspondent pas.');
      return;
    }

    setLoading(true);

    try {
      const res = await settingsService.updatePin(pinKey, cleanPin, adminEmail);
      if (res.success) {
        onSuccess();
      } else {
        setError(res.error || 'Erreur lors de la mise à jour du PIN.');
      }
    } catch (err: any) {
      setError(err.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 transition-all duration-200">
      <div 
        className="fixed inset-0 cursor-pointer"
        onClick={() => {
          if (!loading) onClose();
        }}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient accent line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-6 pt-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-lg shadow-indigo-900/20 mb-3 ring-4 ring-[#FC9905]/20">
            <Lock className="w-7 h-7 text-[#FC9905]" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-[#110195] dark:text-white tracking-tight">
            Modifier {pinMeta.name}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
            {pinMeta.description}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Nouveau Code PIN
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3.5 text-gray-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="••••"
                maxLength={10}
                required
                className="w-full pl-10 pr-12 py-3 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-mono text-center text-lg tracking-[0.2em] outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Confirmer le Code PIN
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3.5 text-gray-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="••••"
                maxLength={10}
                required
                className="w-full pl-10 pr-12 py-3 bg-gray-50/80 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-mono text-center text-lg tracking-[0.2em] outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 text-center flex items-center justify-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Buttons */}
          <div className="pt-2 space-y-2">
            <button
              type="submit"
              disabled={loading || !newPin.trim() || !confirmPin.trim()}
              className="w-full py-3 px-4 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] active:scale-[0.99] transition-all shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Enregistrer la modification</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-sm cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </form>
      </motion.div>
    </div>,
    document.body
  );
}

export default PinEditModal;
