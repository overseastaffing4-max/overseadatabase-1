// src/components/EmployeeCreateAuthModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Loader2,
  X,
  ArrowLeft,
  LogIn,
} from 'lucide-react';
import { adminService } from '../services/adminService';

interface EmployeeCreateAuthModalProps {
  isOpen?: boolean;
  onSuccess: (adminUser: any) => void;
  onCancel: () => void;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export function EmployeeCreateAuthModal({
  isOpen = true,
  onSuccess,
  onCancel,
}: EmployeeCreateAuthModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Rate Limiting State
  const [attempts, setAttempts] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('employee_create_failed_attempts');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('employee_create_lockout_until');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [remainingTimeSeconds, setRemainingTimeSeconds] = useState<number>(0);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        emailInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Lockout countdown
  useEffect(() => {
    const checkLockout = () => {
      const now = Date.now();
      if (lockoutUntil > now) {
        setRemainingTimeSeconds(Math.ceil((lockoutUntil - now) / 1000));
      } else {
        setRemainingTimeSeconds(0);
        if (lockoutUntil > 0) {
          setLockoutUntil(0);
          setAttempts(0);
          try {
            localStorage.removeItem('employee_create_lockout_until');
            localStorage.setItem('employee_create_failed_attempts', '0');
          } catch {}
        }
      }
    };
    checkLockout();
    const interval = setInterval(checkLockout, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  if (!isOpen) return null;

  const isLockedOut = lockoutUntil > Date.now();

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onCancel();
  };

  const registerFailedAttempt = (): number => {
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);
    try {
      localStorage.setItem('employee_create_failed_attempts', newAttempts.toString());
    } catch {}
    if (newAttempts >= MAX_FAILED_ATTEMPTS) {
      const lockoutTime = Date.now() + LOCKOUT_DURATION_MS;
      setLockoutUntil(lockoutTime);
      try {
        localStorage.setItem('employee_create_lockout_until', lockoutTime.toString());
      } catch {}
    }
    return newAttempts;
  };

  const resetFailedAttempts = () => {
    setAttempts(0);
    try {
      localStorage.removeItem('employee_create_failed_attempts');
      localStorage.removeItem('employee_create_lockout_until');
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLockedOut) return;

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail) {
      setError('Veuillez entrer votre adresse email.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Adresse email invalide.');
      return;
    }
    if (!cleanPassword) {
      setError('Veuillez entrer votre mot de passe.');
      return;
    }

    setLoading(true);

    try {
      const result = await adminService.login(cleanEmail, cleanPassword);

      if (!result.success || !result.admin) {
        const newAttempts = registerFailedAttempt();
        if (newAttempts >= MAX_FAILED_ATTEMPTS) {
          setError(
            `Nombre maximal de tentatives atteint (${MAX_FAILED_ATTEMPTS}/${MAX_FAILED_ATTEMPTS}). Accès bloqué pendant 15 minutes.`
          );
        } else {
          setError(
            result.error ||
              `Email ou mot de passe incorrect (${newAttempts}/${MAX_FAILED_ATTEMPTS}).`
          );
        }
        return;
      }

      // Check allowed roles
      const userRole = (result.admin.role || 'secondary').toLowerCase();
      const forbiddenRoles = ['guest', 'candidate'];
      if (forbiddenRoles.includes(userRole)) {
        registerFailedAttempt();
        setError(`Accès refusé : rôle "${result.admin.role}" non autorisé.`);
        return;
      }

      resetFailedAttempts();
      onSuccess(result.admin);
    } catch (err: any) {
      console.error('Authentication error:', err);
      setError(err?.message || 'Une erreur est survenue lors de la vérification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
      onKeyDown={handleKeyDown}
      onClick={onCancel}
    >
      <div
        className="relative z-10 bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        <button
          type="button"
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-[#110195]/10 dark:bg-blue-950/50 flex items-center justify-center mb-4 shadow-sm border border-[#110195]/15">
            <ShieldCheck className="w-8 h-8 text-[#110195] dark:text-[#FC9905]" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-[#110195] dark:text-white tracking-tight">
            Autorisation Requise
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Veuillez vous authentifier avec vos identifiants administrateur pour créer un nouvel employé.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1 leading-relaxed">{error}</div>
          </div>
        )}

        {/* Lockout banner */}
        {isLockedOut && (
          <div className="mb-5 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl flex items-center gap-2.5 text-amber-800 dark:text-amber-200 text-xs font-bold">
            <Lock className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Accès temporairement verrouillé. Réessayez dans {formatTime(remainingTimeSeconds)}.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Adresse Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                ref={emailInputRef}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLockedOut || loading}
                placeholder="admin@overseastaffing.com"
                autoComplete="email"
                className="w-full h-11 pl-10 pr-4 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] transition-all disabled:opacity-50"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLockedOut || loading}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full h-11 pl-10 pr-11 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] transition-all disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer p-1"
                title={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Entrez vos identifiants autorisés
            </p>
          </div>

          <div className="pt-2 space-y-2">
            <button
              type="submit"
              disabled={isLockedOut || loading || !email.trim() || !password.trim()}
              className="w-full h-11 px-6 rounded-lg bg-[#FC9905] hover:bg-[#e88900] active:scale-[0.99] text-white font-bold text-sm shadow-md transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Vérification...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Valider et continuer</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full h-11 px-6 rounded-lg border border-[#110195]/30 text-[#110195] dark:text-blue-300 hover:bg-[#110195]/5 dark:hover:bg-blue-950/40 text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Annuler</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EmployeeCreateAuthModal;
