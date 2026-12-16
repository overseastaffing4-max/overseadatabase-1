// src/components/admin/attendance/AttendanceSettingsPinGuard.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck, AlertCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { projectCredentialsService } from '../../../services/projectCredentialsService';
import { auditService } from '../../../services/auditService';
import { INACTIVITY_STORAGE_KEYS } from '../../../hooks/useInactivityTimer';
import { useSessionLock } from '../../../hooks/useSessionLock';
import { SessionPinLockModal } from '../../common/SessionPinLockModal';
import AutoLockCountdownModal from '../../common/AutoLockCountdownModal';

interface AttendanceSettingsPinGuardProps {
  children: React.ReactNode;
}

export const ATTENDANCE_SETTINGS_SESSION_KEY = 'attendance_settings_session';
const FAILED_ATTEMPTS_KEY = 'attendance_settings_failed_attempts';
const LOCKOUT_UNTIL_KEY = 'attendance_settings_lockout_until';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const ALLOWED_ROLES = ['super admin', 'superadmin', 'principal', 'supreme admin', 'supreme', 'admin', 'super'];

function isRoleAllowed(role?: string | null): boolean {
  if (!role) return false;
  return ALLOWED_ROLES.includes(String(role).trim().toLowerCase());
}

export default function AttendanceSettingsPinGuard({ children }: AttendanceSettingsPinGuardProps) {
  const [isVerified, setIsVerified] = useState(false);
  const [checking, setChecking] = useState(true);
  const [enteredPin, setEnteredPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const navigate = useNavigate();

  const { isLocked, isWarning, secondsRemaining, unlock, resetTimer, lockNow } = useSessionLock({
    enabled: isVerified,
    storageKey: INACTIVITY_STORAGE_KEYS.ATTENDANCE,
    defaultMinutes: 5,
  });

  // Session check on mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(ATTENDANCE_SETTINGS_SESSION_KEY);
      if (stored) {
        const session = JSON.parse(stored);
        if (session?.nameUser && isRoleAllowed(session?.role)) {
          setIsVerified(true);
        } else {
          sessionStorage.removeItem(ATTENDANCE_SETTINGS_SESSION_KEY);
        }
      }
    } catch {}
    setChecking(false);
  }, []);

  // Lockout check on mount
  useEffect(() => {
    try {
      const until = localStorage.getItem(LOCKOUT_UNTIL_KEY);
      if (until) {
        const remaining = Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000));
        if (remaining > 0) {
          setLockoutRemaining(remaining);
        } else {
          localStorage.removeItem(LOCKOUT_UNTIL_KEY);
          localStorage.removeItem(FAILED_ATTEMPTS_KEY);
        }
      }
    } catch {}
  }, []);

  // Countdown for lockout
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const t = setInterval(() => {
      setLockoutRemaining((r) => {
        if (r <= 1) {
          try {
            localStorage.removeItem(LOCKOUT_UNTIL_KEY);
            localStorage.removeItem(FAILED_ATTEMPTS_KEY);
          } catch {}
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [lockoutRemaining]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setPinError('');
    setPinLoading(true);

    try {
      const cleanPin = enteredPin.trim().replace(/[^0-9]/g, '');
      if (!cleanPin || cleanPin.length !== 6) {
        setPinError('Veuillez saisir un code PIN à 6 chiffres');
        setPinLoading(false);
        return;
      }

      const credential = await projectCredentialsService.verifyPin(cleanPin);

      if (!credential) {
        try {
          const failed = parseInt(localStorage.getItem(FAILED_ATTEMPTS_KEY) || '0', 10) + 1;
          localStorage.setItem(FAILED_ATTEMPTS_KEY, String(failed));
          if (failed >= MAX_ATTEMPTS) {
            const until = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString();
            localStorage.setItem(LOCKOUT_UNTIL_KEY, until);
            setLockoutRemaining(LOCKOUT_MINUTES * 60);
            setPinError(`Trop de tentatives. Verrouillé pour ${LOCKOUT_MINUTES} minutes.`);
          } else {
            setPinError(`Code PIN invalide (${failed}/${MAX_ATTEMPTS})`);
          }
        } catch {}
        setEnteredPin('');
        setPinLoading(false);
        return;
      }

      // Role check — Member strictly blocked
      if (!isRoleAllowed(credential.role)) {
        setPinError('Accès refusé : les Members ne peuvent pas accéder aux paramètres Attendance.');
        setEnteredPin('');
        setPinLoading(false);
        return;
      }

      // Reset attempts
      try {
        localStorage.removeItem(FAILED_ATTEMPTS_KEY);
        localStorage.removeItem(LOCKOUT_UNTIL_KEY);
      } catch {}

      // Save session
      const nameUser = credential.name_user || credential.nameUser || 'Admin';
      try {
        sessionStorage.setItem(
          ATTENDANCE_SETTINGS_SESSION_KEY,
          JSON.stringify({
            nameUser,
            role: credential.role,
            authenticatedAt: new Date().toISOString(),
          })
        );
      } catch {}

      // Audit log
      try {
        await auditService.log(nameUser, 'attendance_settings_login', {
          action: 'Connexion aux paramètres Attendance',
          role: credential.role,
          timestamp: new Date().toISOString(),
        });
      } catch {}

      setIsVerified(true);
      setEnteredPin('');
      setPinLoading(false);
    } catch (err: any) {
      console.error('AttendanceSettingsPinGuard verify error:', err);
      setPinError(err?.message || 'Erreur de vérification');
      setPinLoading(false);
    }
  };

  // Manual lock listener
  useEffect(() => {
    const handleLock = () => {
      try {
        sessionStorage.removeItem(ATTENDANCE_SETTINGS_SESSION_KEY);
      } catch {}
      setIsVerified(false);
      setEnteredPin('');
      setPinError('');
    };
    window.addEventListener('attendance_settings_lock', handleLock);
    return () => window.removeEventListener('attendance_settings_lock', handleLock);
  }, []);

  if (checking) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0d017a]">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (isVerified) {
    return (
      <>
        {children}

        {isLocked && (
          <SessionPinLockModal
            pinType="project"
            title="Paramètres Attendance verrouillés"
            allowedRoles={ALLOWED_ROLES}
            onSuccess={(credential) => {
              if (credential) {
                const nameUser = credential.name_user || credential.nameUser || 'Admin';
                try {
                  sessionStorage.setItem(
                    ATTENDANCE_SETTINGS_SESSION_KEY,
                    JSON.stringify({
                      nameUser,
                      role: credential.role,
                      authenticatedAt: new Date().toISOString(),
                    })
                  );
                } catch {}
              }
              unlock();
            }}
            onCancel={() => {
              try {
                sessionStorage.removeItem(ATTENDANCE_SETTINGS_SESSION_KEY);
              } catch {}
              setIsVerified(false);
              navigate('/attendance');
            }}
          />
        )}

        <AutoLockCountdownModal
          isOpen={isWarning && !isLocked}
          secondsRemaining={secondsRemaining}
          onStayLoggedIn={resetTimer}
          onLockNow={lockNow}
          totalCountdown={30}
        />
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0d017a]">
      <div className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8">
        <button
          type="button"
          onClick={() => navigate('/attendance')}
          className="absolute top-4 right-4 p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-200 transition-colors cursor-pointer"
          title="Retour à Attendance"
          aria-label="Close"
        >
          ✕
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-md shrink-0">
            <ShieldCheck className="w-7 h-7 text-[#FC9905]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#110195] dark:text-white">
              Attendance Settings Access
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Enter your PIN to access settings
            </p>
          </div>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Security Code
            </label>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                autoFocus
                placeholder="••••••"
                value={enteredPin}
                onChange={(e) => setEnteredPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                disabled={lockoutRemaining > 0 || pinLoading}
                className="w-full text-center tracking-[0.6em] text-3xl font-bold px-12 py-4 border-2 border-gray-300 dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] focus:border-[#FC9905] outline-none disabled:opacity-50"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPin((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg cursor-pointer"
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {lockoutRemaining > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Trop de tentatives ({Math.floor(lockoutRemaining / 60)}:
                {String(lockoutRemaining % 60).padStart(2, '0')})
              </span>
            </div>
          )}

          {pinError && lockoutRemaining <= 0 && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={pinLoading || enteredPin.length !== 6 || lockoutRemaining > 0}
            className="w-full py-4 bg-[#110195] hover:bg-[#0d017a] text-white font-bold text-sm rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            {pinLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Vérification...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-5 h-5" />
                <span>Accéder</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
