// src/components/admin/followup/settings/FollowupSettingsAuthGuard.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FollowupSettingsAuthModal } from './FollowupSettingsAuthModal';
import { SessionPinLockModal } from '../../../common/SessionPinLockModal';
import { Loader2 } from 'lucide-react';
import { useInactivityTimer, INACTIVITY_STORAGE_KEYS } from '../../../../hooks/useInactivityTimer';
import AutoLockCountdownModal from '../../../common/AutoLockCountdownModal';

export interface FollowupSettingsSession {
  nameUser: string;
  role: string;
  authenticatedAt: number;
}

export function getFollowupSettingsSession(): FollowupSettingsSession | null {
  try {
    const raw =
      sessionStorage.getItem('followup_settings_session') ||
      sessionStorage.getItem('super_admin_session') ||
      sessionStorage.getItem('project_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.nameUser || parsed.email)) {
      const role = parsed.role;
      if (
        role === 'Super Admin' ||
        role === 'Admin' ||
        role === 'Supreme Admin' ||
        role === 'Supreme' ||
        role === 'principal' ||
        role === 'superadmin' ||
        role === 'secondary' ||
        role === 'Secondary' ||
        role === 'Member'
      ) {
        return {
          nameUser: parsed.nameUser || parsed.email || 'Admin',
          role: parsed.role || 'Super Admin',
          authenticatedAt: parsed.authenticatedAt || Date.now(),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function logoutFollowupSettings() {
  try {
    sessionStorage.removeItem('followup_settings_authenticated');
    sessionStorage.removeItem('followup_settings_session');
  } catch (err) {
    console.error('Logout error:', err);
  }
  window.dispatchEvent(new CustomEvent('followup-settings-lock'));
}

interface FollowupSettingsAuthGuardProps {
  children: React.ReactNode;
}

export function FollowupSettingsAuthGuard({ children }: FollowupSettingsAuthGuardProps) {
  const [session, setSession] = useState<FollowupSettingsSession | null>(() => getFollowupSettingsSession());
  const [isVerified, setIsVerified] = useState<boolean>(() => {
    return (
      sessionStorage.getItem('followup_settings_authenticated') === 'true' &&
      !!getFollowupSettingsSession()
    );
  });
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const navigate = useNavigate();

  // Full logout (used only when session is revoked / manual logout)
  const handleFullLogout = useCallback(() => {
    try {
      sessionStorage.removeItem('followup_settings_authenticated');
      sessionStorage.removeItem('followup_settings_session');
    } catch (e) {
      console.warn('Erreur suppression session:', e);
    }
    setSession(null);
    setIsVerified(false);
    setIsSessionLocked(false);
  }, []);

  // Inactivity auto-lock timer for Followup Settings: locks with PIN without destroying user session
  const { isWarning, secondsRemaining, resetTimer } = useInactivityTimer({
    storageKey: INACTIVITY_STORAGE_KEYS.FOLLOWUP,
    defaultMinutes: 5,
    countdownSeconds: 30,
    enabled: isVerified && !isSessionLocked,
    onTimeout: () => {
      setIsSessionLocked(true);
    },
  });

  // Listen for manual lock events
  useEffect(() => {
    const onLockEvent = () => handleFullLogout();
    window.addEventListener('followup-settings-lock', onLockEvent);
    window.addEventListener('followup_settings_lock', onLockEvent);
    return () => {
      window.removeEventListener('followup-settings-lock', onLockEvent);
      window.removeEventListener('followup_settings_lock', onLockEvent);
    };
  }, [handleFullLogout]);

  useEffect(() => {
    try {
      const auth = sessionStorage.getItem('followup_settings_authenticated');
      const sess = getFollowupSettingsSession();
      if (auth === 'true' && sess) {
        setSession(sess);
        setIsVerified(true);
      } else {
        setIsVerified(false);
      }
    } catch (e) {
      console.warn('Erreur lecture sessionStorage:', e);
      setIsVerified(false);
    } finally {
      setChecking(false);
    }
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#110195]/95 via-[#1E1B4B] to-[#0F172A] text-white">
        <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 shadow-xl">
          <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
          <span className="text-sm font-medium tracking-wide">Verifying access...</span>
        </div>
      </div>
    );
  }

  if (!isVerified) {
    return (
      <FollowupSettingsAuthModal
        onSuccess={() => {
          const sess = getFollowupSettingsSession();
          setSession(sess);
          setIsVerified(true);
        }}
        onCancel={() => {
          if (window.history.length > 1) {
            navigate(-1);
          } else {
            navigate('/followup');
          }
        }}
      />
    );
  }

  return (
    <>
      {children}

      {/* PIN unlock modal after inactivity */}
      {isSessionLocked && (
        <SessionPinLockModal
          pinType="followup"
          title="Follow-up Settings Locked"
          onSuccess={() => {
            setIsSessionLocked(false);
            resetTimer();
          }}
          onCancel={() => {
            setIsSessionLocked(false);
            navigate('/followup');
          }}
        />
      )}

      {/* Compte à rebours avant verrouillage */}
      <AutoLockCountdownModal
        isOpen={isWarning && !isSessionLocked}
        secondsRemaining={secondsRemaining}
        onStayLoggedIn={resetTimer}
        onLockNow={() => {
          setIsSessionLocked(true);
        }}
        totalCountdown={30}
      />
    </>
  );
}

export default FollowupSettingsAuthGuard;
