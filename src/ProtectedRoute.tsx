import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Loader2, 
  KeyRound, 
  Lock, 
  ShieldAlert, 
  Clock, 
  Crown, 
  Eye, 
  EyeOff, 
  ArrowLeft, 
  ShieldCheck,
  CheckCircle2,
  AlertOctagon
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { Link } from 'react-router-dom';
import { MESSAGES } from './utils/messages';
import { getUserFriendlyErrorMessage } from './utils/errorHandler';
import { projectCredentialsService } from './services/projectCredentialsService';
import { projectHistoryService } from './services/projectHistoryService';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export interface SuperAdminSession {
  nameUser: string;
  role: string;
  authenticatedAt: number;
}

export type AdminSession = SuperAdminSession;

export function getSuperAdminSession(): SuperAdminSession | null {
  try {
    const raw = sessionStorage.getItem('super_admin_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.nameUser) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function logoutSuperAdmin() {
  try {
    sessionStorage.removeItem('super_admin_session');
    window.location.href = '/';
  } catch (err) {
    console.error('Logout error:', err);
  }
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [session, setSession] = useState<SuperAdminSession | null>(() => getSuperAdminSession());
  const [pinCode, setPinCode] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [errorDetails, setErrorDetails] = useState<{ nameUser?: string; currentRole?: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Rate Limiting State
  const [attempts, setAttempts] = useState<number>(() => {
    const saved = localStorage.getItem('super_admin_failed_attempts');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    const saved = localStorage.getItem('super_admin_lockout_until');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [remainingTimeSeconds, setRemainingTimeSeconds] = useState<number>(0);

  // Timer effect for countdown & checking expiry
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
          localStorage.removeItem('super_admin_lockout_until');
          localStorage.setItem('super_admin_failed_attempts', '0');
        }
      }
    };

    checkLockout();
    const interval = setInterval(checkLockout, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  const isLockedOut = lockoutUntil > Date.now();

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setErrorDetails(null);

    if (isLockedOut) {
      return;
    }

    const trimmedPin = pinCode.trim();
    if (!trimmedPin || trimmedPin.length !== 6 || !/^\d{6}$/.test(trimmedPin)) {
      setAuthError(isFr ? 'Veuillez saisir un code PIN valide à 6 chiffres.' : 'Please enter a valid 6-digit PIN code.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Check if PIN exists in project_credentials
      const userDoc = await projectCredentialsService.verifyPin(trimmedPin);

      // Check existence
      if (!userDoc) {
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        localStorage.setItem('super_admin_failed_attempts', newAttempts.toString());

        if (newAttempts >= MAX_ATTEMPTS) {
          const lockoutTime = Date.now() + LOCKOUT_DURATION_MS;
          setLockoutUntil(lockoutTime);
          localStorage.setItem('super_admin_lockout_until', lockoutTime.toString());
          setAuthError(
            isFr
              ? `Nombre maximal de tentatives atteint (5/5). L'accès aux Paramètres est verrouillé pendant 15 minutes.`
              : `Maximum attempts reached (5/5). Access to Settings is locked for 15 minutes.`
          );
        } else {
          setAuthError(
            isFr
              ? `Code PIN inexistant ou erroné (${newAttempts}/${MAX_ATTEMPTS} essais).`
              : `PIN code not found or incorrect (${newAttempts}/${MAX_ATTEMPTS} attempts).`
          );
        }
        return;
      }

      // 2. Check Role: Allow Admin, Super Admin, Supreme Admin
      const userName = userDoc.name_user || userDoc.nameUser || userDoc.name || 'Utilisateur';
      let userRole = userDoc.role;
      if (!userRole) {
        userRole = userName === 'MIKE THOMPSON' ? 'Super Admin' : 'Admin';
      }
      // Normalize legacy roles
      if (userRole === 'Super') {
        userRole = 'Admin';
      }
      if (userRole === 'admin - 1' || userRole === 'member') {
        userRole = 'Member';
      }

      if (userRole !== 'Super Admin' && userRole !== 'Admin' && userRole !== 'Supreme Admin') {
        // PIN exists but role is not authorized -> Refuse access
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        localStorage.setItem('super_admin_failed_attempts', newAttempts.toString());

        setErrorDetails({
          nameUser: userName,
          currentRole: userRole
        });

        if (newAttempts >= MAX_ATTEMPTS) {
          const lockoutTime = Date.now() + LOCKOUT_DURATION_MS;
          setLockoutUntil(lockoutTime);
          localStorage.setItem('super_admin_lockout_until', lockoutTime.toString());
        }

        setAuthError(
          isFr
            ? `Accès Refusé : Le code PIN est valide pour "${userName}", mais son rôle est "${userRole}". Seuls les administrateurs peuvent accéder.`
            : `Access Denied: The PIN code belongs to "${userName}", but their role is "${userRole}". Only administrators can access.`
        );
        return;
      }

      // Log the login to project_history
      try {
        await projectHistoryService.logLogin(userName, userRole);
      } catch (err) {
        console.error('Error logging to history:', err);
      }

      // 3. User is valid! Grant access
      const newSession: SuperAdminSession = {
        nameUser: userName,
        role: userRole,
        authenticatedAt: Date.now()
      };

      sessionStorage.setItem('super_admin_session', JSON.stringify(newSession));
      setSession(newSession);

      // Reset lockout & attempts
      setAttempts(0);
      setLockoutUntil(0);
      localStorage.removeItem('super_admin_failed_attempts');
      localStorage.removeItem('super_admin_lockout_until');
      setAuthError('');
      setErrorDetails(null);

    } catch (err: any) {
      console.error('Super Admin Auth Error:', err);
      setAuthError(getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.AUTH_FAILED : 'An error occurred during verification.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // If already authenticated, display protected children
  if (session && (session.role === 'Super Admin' || session.role === 'Admin' || session.role === 'Supreme Admin')) {
    return <>{children}</>;
  }

  // Otherwise, display the Super Admin PIN Barrier
  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#020617] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.96, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 dark:border-gray-800"
      >
        {/* Header Gradient */}
        <div className="p-8 text-center bg-gradient-to-br from-[#110195] via-[#1a0f9b] to-[#FC9905] text-white relative">
          <div className="mx-auto w-18 h-18 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mb-4 shadow-inner border border-white/20">
            {isLockedOut ? (
              <Lock className="w-9 h-9 text-amber-300 animate-pulse" />
            ) : (
              <Crown className="w-9 h-9 text-amber-300 drop-shadow-md" />
            )}
          </div>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400/20 text-amber-200 border border-amber-300/30 uppercase tracking-wider mb-2">
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            <span>{isFr ? "Accès Restreint : Super Admin" : "Restricted Access: Admin"}</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {isFr ? "Portail Paramètres Sécurisé" : "Secure Settings Portal"}
          </h2>
          <p className="text-white/80 text-xs sm:text-sm mt-1.5 max-w-sm mx-auto">
            {isFr 
              ? "Entrez votre code PIN Super Admin à 6 chiffres pour déverrouiller les paramètres et l'administration." 
              : "Enter your 6-digit Super Admin PIN to unlock settings and administrative tools."}
          </p>
        </div>

        {/* PIN Entry Form */}
        <form onSubmit={handlePinSubmit} className="p-6 sm:p-8 space-y-5">
          {/* Lockout Warning Box */}
          {isLockedOut ? (
            <div className="p-5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl text-amber-800 dark:text-amber-300 text-center space-y-2.5">
              <div className="flex items-center justify-center gap-2 font-bold text-base text-amber-900 dark:text-amber-200">
                <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <span>{isFr ? "Portail Temporairement Verrouillé" : "Portal Temporarily Locked"}</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-400">
                {isFr 
                  ? "Suite à 5 tentatives infructueuses ou non autorisées, l'accès est bloqué pendant 15 minutes par mesure de sécurité." 
                  : "After 5 failed or unauthorized attempts, access is locked for 15 minutes for security."}
              </p>
              <div className="inline-flex items-center gap-2 pt-2 px-4 py-1.5 bg-amber-100 dark:bg-amber-900/50 rounded-full font-mono text-sm font-bold text-amber-900 dark:text-amber-100 shadow-xs">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-spin" />
                <span>{isFr ? "Temps restant :" : "Time remaining:"} {formatTime(remainingTimeSeconds)}</span>
              </div>
            </div>
          ) : authError ? (
            /* Error Warning Box */
            <div className="p-4 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-2xl border border-red-200 dark:border-red-900/60 space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-red-800 dark:text-red-200 text-xs uppercase tracking-wider">
                    {isFr ? "Vérification de Sécurité Échouée" : "Security Verification Failed"}
                  </h4>
                  <p className="text-xs mt-1 leading-relaxed">{authError}</p>
                </div>
              </div>

              {errorDetails && (
                <div className="mt-2 pt-2 border-t border-red-200 dark:border-red-900/40 flex items-center justify-between text-xs font-semibold">
                  <span className="text-gray-600 dark:text-gray-400">
                    {isFr ? "Utilisateur :" : "User:"} <strong className="text-gray-900 dark:text-white">{errorDetails.nameUser}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 text-[10px] uppercase font-bold">
                    {isFr ? "Rôle actuel :" : "Current role:"} {errorDetails.currentRole}
                  </span>
                </div>
              )}
            </div>
          ) : null}

          {/* PIN Input Field */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {isFr ? "Code PIN Super Admin *" : "Super Admin PIN Code *"}
              </label>
              {attempts > 0 && !isLockedOut && (
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  {attempts}/{MAX_ATTEMPTS} {isFr ? "essais" : "attempts"}
                </span>
              )}
            </div>

            <div className="relative">
              <KeyRound className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                required
                disabled={isLockedOut}
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full pl-11 pr-12 py-3 bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-2xl text-center text-xl font-mono font-extrabold tracking-[0.4em] text-gray-900 dark:text-white focus:border-[#110195] dark:focus:border-[#FC9905] outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:font-normal placeholder:text-gray-400"
                placeholder={isFr ? "Code à 6 chiffres" : "6-digit PIN"}
                autoFocus
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPin(!showPin)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg"
              >
                {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>
                {isFr 
                  ? "" 
                  : ""}
              </span>
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || isLockedOut || pinCode.length !== 6}
            className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-[#110195] to-[#FC9905] text-white font-bold rounded-2xl hover:shadow-lg hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-md text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{isFr ? "Vérification en cours..." : "Verifying PIN..."}</span>
              </>
            ) : (
              <>
                <Crown className="w-4 h-4 text-amber-300" />
                <span>{isFr ? "Déverrouiller les Paramètres" : "Unlock Settings"}</span>
              </>
            )}
          </button>

          {/* Back link */}
          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#110195] dark:hover:text-[#FC9905] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isFr ? "Retour à l'Annuaire des Projets" : "Back to Project Directory"}</span>
            </Link>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
