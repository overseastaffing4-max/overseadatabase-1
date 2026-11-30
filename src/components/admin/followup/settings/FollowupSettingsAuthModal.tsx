// src/components/admin/followup/settings/FollowupSettingsAuthModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Mail, Lock, Eye, EyeOff, ShieldCheck, AlertCircle, Loader2,
  X, ArrowLeft, LogIn,
} from 'lucide-react';
import { adminService } from '../../../../services/adminService';

interface FollowupSettingsAuthModalProps {
  onSuccess: () => void;
  onCancel?: () => void;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export function FollowupSettingsAuthModal({
  onSuccess,
  onCancel,
}: FollowupSettingsAuthModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Rate Limiting State
  const [attempts, setAttempts] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('followup_settings_failed_attempts');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('followup_settings_lockout_until');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [remainingTimeSeconds, setRemainingTimeSeconds] = useState<number>(0);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      emailInputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, []);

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
            localStorage.removeItem('followup_settings_lockout_until');
            localStorage.setItem('followup_settings_failed_attempts', '0');
          } catch {}
        }
      }
    };
    checkLockout();
    const interval = setInterval(checkLockout, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  const isLockedOut = lockoutUntil > Date.now();

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && onCancel) onCancel();
  };

  const registerFailedAttempt = (): number => {
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);
    try {
      localStorage.setItem('followup_settings_failed_attempts', newAttempts.toString());
    } catch {}
    if (newAttempts >= MAX_FAILED_ATTEMPTS) {
      const lockoutTime = Date.now() + LOCKOUT_DURATION_MS;
      setLockoutUntil(lockoutTime);
      try {
        localStorage.setItem('followup_settings_lockout_until', lockoutTime.toString());
      } catch {}
    }
    return newAttempts;
  };

  const resetFailedAttempts = () => {
    setAttempts(0);
    try {
      localStorage.removeItem('followup_settings_failed_attempts');
      localStorage.removeItem('followup_settings_lockout_until');
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLockedOut) return;

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Invalid email address.');
      return;
    }
    if (!cleanPassword) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);

    try {
      const result = await adminService.login(cleanEmail, cleanPassword);

      if (!result.success || !result.admin) {
        const newAttempts = registerFailedAttempt();
        if (newAttempts >= MAX_FAILED_ATTEMPTS) {
          setError(
            `Maximum attempts reached (${MAX_FAILED_ATTEMPTS}/${MAX_FAILED_ATTEMPTS}). Access locked for 15 minutes.`
          );
        } else {
          setError(
            result.error ||
              `Incorrect email or password (${newAttempts}/${MAX_FAILED_ATTEMPTS}).`
          );
        }
        return;
      }

      // Check role
      let userRole = result.admin.role || 'secondary';
      if (userRole === 'Super') userRole = 'Admin';
      if (userRole === 'admin - 1' || userRole === 'member') userRole = 'Member';

      const allowedRoles = [
        'Super Admin',
        'Admin',
        'Supreme Admin',
        'Supreme',
        'principal',
        'superadmin',
        'secondary',
        'Secondary',
        'Member',
      ];
      if (!allowedRoles.includes(userRole)) {
        registerFailedAttempt();
        setError(
          `Access denied: role "${userRole}" lacks permissions for Follow-up settings.`
        );
        return;
      }

      // Success
      const sessionData = {
        nameUser: result.admin.email,
        email: result.admin.email,
        role: result.admin.role,
        authenticatedAt: Date.now(),
      };

      try {
        sessionStorage.setItem('followup_settings_authenticated', 'true');
        sessionStorage.setItem('followup_settings_session', JSON.stringify(sessionData));
        sessionStorage.setItem('project_session', JSON.stringify(sessionData));
        sessionStorage.setItem('super_admin_session', JSON.stringify(sessionData));
        resetFailedAttempts();
      } catch (err) {
        console.warn('Session storage error:', err);
      }

      onSuccess();
    } catch (err: any) {
      console.error('Authentication error:', err);
      setError(err?.message || 'An error occurred during verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0d017a] p-4 overflow-y-auto animate-in fade-in duration-200"
      onKeyDown={handleKeyDown}
    >
      <div className="relative z-10 bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="absolute top-4 right-4 p-1.5 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Header Icon */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-[#110195]/10 dark:bg-blue-950/50 flex items-center justify-center mb-4 shadow-sm border border-[#110195]/15">
            <ShieldCheck className="w-8 h-8 text-[#110195] dark:text-[#FC9905]" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-[#110195] dark:text-white tracking-tight">
            Secure Access
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Log in with your administrator email and password to access Follow-up settings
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
            <span>Locked out. Retry in {formatTime(remainingTimeSeconds)}.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Email Address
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
              Password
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
                title={showPassword ? 'Hide' : 'Show'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Use your registered administrator credentials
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
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Log In</span>
                </>
              )}
            </button>

            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-full h-11 px-6 rounded-lg border border-[#110195]/30 text-[#110195] dark:text-blue-300 hover:bg-[#110195]/5 dark:hover:bg-blue-950/40 text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default FollowupSettingsAuthModal;