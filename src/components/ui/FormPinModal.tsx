// src/components/ui/FormPinModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, X, Eye, EyeOff, ShieldAlert, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { siteService } from '../../services/siteService';

export interface FormPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (verifiedPin: string) => void;
  title?: string;
  description?: string;
  maxLength?: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_SECONDS = 30;

export function FormPinModal({
  isOpen,
  onClose,
  onSuccess,
  title = 'Confirmation requise',
  description = 'Veuillez entrer le code PIN pour soumettre votre application.',
  maxLength = 10,
}: FormPinModalProps) {
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutTimer, setLockoutTimer] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError('');
      setShowPassword(false);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutTimer <= 0) return;

    const interval = setInterval(() => {
      setLockoutTimer((prev) => {
        if (prev <= 1) {
          setError('');
          setFailedAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [lockoutTimer]);

  if (!isOpen) return null;

  const isLockedOut = lockoutTimer > 0;

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) {
      return;
    }
    // Only allow numeric digits 0-9
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLockedOut) return;
    const numericValue = e.target.value.replace(/[^0-9]/g, '').slice(0, maxLength);
    setPin(numericValue);
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLockedOut || loading) return;

    const cleanPin = pin.replace(/[^0-9]/g, '').trim();
    if (!cleanPin) {
      setError('Veuillez entrer le code PIN.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Tenter la vérification via siteService (RPC PostgreSQL et table site.form_pin)
      const isValid = await siteService.verifyFormPin(cleanPin);

      if (isValid) {
        setFailedAttempts(0);
        setError('');
        setPin('');
        onSuccess(cleanPin);
      } else {
        const newFailed = failedAttempts + 1;
        setFailedAttempts(newFailed);
        setPin(''); // Automatically clear PIN field after error

        if (newFailed >= MAX_FAILED_ATTEMPTS) {
          setLockoutTimer(LOCKOUT_DURATION_SECONDS);
          setError(`Trop de tentatives incorrectes. Veuillez patienter ${LOCKOUT_DURATION_SECONDS} secondes.`);
        } else {
          setError('Code PIN incorrect. Veuillez réessayer.');
        }

        // Re-focus after failed attempt
        setTimeout(() => {
          inputRef.current?.focus();
        }, 50);
      }
    } catch (err) {
      console.error('Erreur lors de la vérification du PIN:', err);
      setError('Erreur de vérification. Veuillez vérifier votre connexion.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleModalKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && onClose && !loading) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d017a] p-4 transition-all duration-300"
      onKeyDown={handleModalKeyDown}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="relative bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden"
      >
        {/* Subtle decorative top bar gradient (#110195 to #FC9905) */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="absolute top-4 right-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Fermer sans soumettre"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header with Lock Icon */}
        <div className="text-center mb-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-lg shadow-indigo-900/20 mb-4 ring-4 ring-[#FC9905]/20">
            <Lock className="w-7 h-7 text-[#FC9905]" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-[#110195] dark:text-white tracking-tight">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
            {description}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <div className="relative flex items-center">
              <div className="absolute left-3.5 flex items-center pointer-events-none text-gray-400 dark:text-gray-500">
                <KeyRound className="w-5 h-5" />
              </div>
              <input
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                value={pin}
                onKeyDown={handleInputKeyDown}
                onChange={handleInputChange}
                placeholder="••••"
                maxLength={maxLength}
                autoFocus
                disabled={loading || isLockedOut}
                className="w-full pl-11 pr-12 py-3.5 bg-gray-50/80 dark:bg-gray-900/60 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-mono text-center text-xl tracking-[0.25em] outline-none focus:ring-2 focus:ring-[#FC9905] focus:border-transparent transition-all shadow-inner placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:text-gray-400 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                disabled={isLockedOut}
                className="absolute right-3.5 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg transition-colors cursor-pointer"
                title={showPassword ? 'Masquer le code' : 'Afficher le code'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Error Message */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 text-center flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Lockout notice */}
          {isLockedOut && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs font-medium text-amber-700 dark:text-amber-300 text-center flex items-center justify-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Réessai disponible dans : {lockoutTimer}s</span>
            </div>
          )}

          {/* Actions: Confirmer & Annuler */}
          <div className="space-y-2 pt-2">
            <button
              type="submit"
              disabled={!pin.trim() || loading || isLockedOut}
              className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] active:scale-[0.99] transition-all shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Vérification...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmer</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-sm cursor-pointer disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default FormPinModal;
