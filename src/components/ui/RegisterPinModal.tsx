// src/components/ui/RegisterPinModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, X, Loader2, Check, AlertCircle } from 'lucide-react';
import { siteService } from '../../services/siteService';
import { useLanguage } from '../../LanguageContext';

export interface RegisterPinModalProps {
  onSuccess: () => void;
  onCancel: () => void;
  title?: string;
  description?: string;
  maxLength?: number;
}

export function RegisterPinModal({
  onSuccess,
  onCancel,
  maxLength = 6,
}: RegisterPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  let isFr = false;
  try {
    const langContext = useLanguage();
    isFr = langContext?.language === 'FR';
  } catch {
    isFr = typeof navigator !== 'undefined' && (navigator.language || '').toLowerCase().startsWith('fr');
  }

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleClose = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onCancel) onCancel();
    navigate('/');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numericValue = e.target.value.replace(/[^0-9]/g, '').slice(0, maxLength);
    setPin(numericValue);
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    const cleanPin = pin.replace(/[^0-9]/g, '').trim();
    if (!cleanPin) {
      setError(isFr ? 'Code PIN requis' : 'Please enter your PIN.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const ok = await siteService.verifyRegisterPin(cleanPin);

      if (ok) {
        setError('');
        setPin('');
        onSuccess();
      } else {
        setError(isFr ? 'Code PIN invalide' : 'Invalid PIN code.');
        setPin('');
        setTimeout(() => {
          inputRef.current?.focus();
        }, 50);
      }
    } catch (err) {
      console.error('Error verifying register PIN:', err);
      setError(isFr ? 'Erreur de vérification. Veuillez réessayer.' : 'Verification error. Please try again.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#0d017a]">
      {/* Carte blanche centrale */}
      <div 
        className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Bouton X en haut à droite */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-500 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Close and go to Home"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header avec icône + titre du module */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-md shrink-0">
            <Lock className="w-7 h-7 text-[#FC9905]" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-xl sm:text-2xl font-bold text-[#110195] dark:text-white truncate">
              Register Access
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {isFr ? 'Saisissez le code PIN Register pour continuer' : 'Enter the Register PIN to continue'}
            </p>
          </div>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Security Code
            </label>
            <input
              ref={inputRef}
              type="password"
              maxLength={maxLength}
              required
              autoFocus
              placeholder="••••••"
              value={pin}
              onChange={handleInputChange}
              className="w-full text-center tracking-[0.6em] text-3xl font-bold px-5 py-4 border-2 border-gray-300 dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] focus:border-[#FC9905] outline-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="w-full py-4 bg-[#110195] hover:bg-[#0d017a] text-white font-bold text-sm rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
            Unlock
          </button>
        </form>
      </div>
    </div>
  );
}

export default RegisterPinModal;
