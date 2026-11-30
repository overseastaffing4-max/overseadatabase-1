// src/components/admin/AdminLogin.tsx
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, Mail, Lock, Eye, EyeOff, Loader2, X, AlertCircle, Sparkles } from 'lucide-react';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { filterAllowedInput, isValidEmail, sanitizeInput } from '../../utils/security';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: () => void;
  loginFn: (email: string, pass: string) => Promise<boolean>;
  error: string | null;
  loading: boolean;
}

export default function AdminLogin({
  isOpen,
  onClose,
  onLoginSuccess,
  loginFn,
  error,
  loading,
}: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[a-zA-Z0-9@._+-]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanEmail = sanitizeInput(email).trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setLocalError(MESSAGES.ERROR.LOGIN_REQUIRED_FIELDS);
      return;
    }

    if (!isValidEmail(cleanEmail)) {
      setLocalError(MESSAGES.ERROR.INVALID_EMAIL);
      return;
    }

    if (cleanPassword.length > 128) {
      setLocalError('Le mot de passe ne peut pas dépasser 128 caractères.');
      return;
    }

    const ok = await loginFn(cleanEmail, cleanPassword);
    if (ok) {
      onLoginSuccess();
    }
  };

  const handleFillDemo = () => {
    setEmail('admin@overseastaffingsolutions.com');
    setPassword('admin123');
    setLocalError(null);
  };

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 dark:border-gray-800 overflow-hidden relative"
      >
        {/* Top Accent bar */}
        <div className="h-2 bg-gradient-to-r from-[#110195] via-[#2A17B8] to-[#FC9905]" />

        {/* Header with Glassmorphism */}
        <div className="p-7 text-center relative bg-gradient-to-b from-blue-50/70 to-transparent dark:from-blue-950/20 dark:to-transparent">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#110195] to-[#FC9905] p-0.5 shadow-lg flex items-center justify-center mb-4">
            <div className="w-full h-full bg-white dark:bg-[#1E293B] rounded-[14px] flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 text-[#FC9905]" />
            </div>
          </div>

          <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
            Portail Administrateur
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 font-medium">
            Accès sécurisé à la gestion des agents et des corrections
          </p>
        </div>

        {/* Form Body */}
        <div className="px-7 pb-8 pt-2">
          {(error || localError) && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl flex items-center gap-2.5 text-xs text-red-700 dark:text-red-300 font-medium"
            >
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{localError || getUserFriendlyErrorMessage(error)}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Email Administrateur
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  maxLength={100}
                  value={email}
                  onKeyDown={handleEmailKeyDown}
                  onChange={(e) => setEmail(filterAllowedInput(e.target.value, 'email').slice(0, 100))}
                  placeholder="admin@overseastaffingsolutions.com"
                  className="w-full pl-11 pr-4 py-3 bg-gray-50/80 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Mot de Passe
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value.slice(0, 128))}
                  placeholder="••••••••••••"
                  className="w-full pl-11 pr-11 py-3 bg-gray-50/80 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-[#110195] to-[#1e0fb0] hover:from-[#0d017a] hover:to-[#170a94] text-white font-bold rounded-xl shadow-lg shadow-blue-950/20 flex items-center justify-center gap-2 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Connexion en cours...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-[#FC9905]" />
                  <span>Se connecter à l'Admin</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Helper */}
          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800 text-center">
            <button
              type="button"
              onClick={handleFillDemo}
              className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-[#FC9905] hover:underline font-semibold"
            >
              
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
