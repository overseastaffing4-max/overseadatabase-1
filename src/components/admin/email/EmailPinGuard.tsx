// src/components/admin/email/EmailPinGuard.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmailPinModal } from './EmailPinModal';
import { SessionPinLockModal } from '../../common/SessionPinLockModal';
import { Loader2 } from 'lucide-react';
import { useInactivityTimer, INACTIVITY_STORAGE_KEYS } from '../../../hooks/useInactivityTimer';
import AutoLockCountdownModal from '../../common/AutoLockCountdownModal';

interface EmailPinGuardProps {
  children: React.ReactNode;
}

export function EmailPinGuard({ children }: EmailPinGuardProps) {
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const navigate = useNavigate();

  const { isWarning, secondsRemaining, resetTimer } = useInactivityTimer({
    storageKey: INACTIVITY_STORAGE_KEYS.EMAIL,
    defaultMinutes: 5,
    countdownSeconds: 30,
    enabled: isVerified && !isSessionLocked,
    onTimeout: () => {
      setIsSessionLocked(true);
    },
  });

  useEffect(() => {
    const handleLockEvent = () => {
      setIsSessionLocked(true);
    };

    window.addEventListener('email_lock', handleLockEvent);
    return () => window.removeEventListener('email_lock', handleLockEvent);
  }, []);

  useEffect(() => {
    try {
      const verified = sessionStorage.getItem('email_pin_verified');
      if (verified === 'true') {
        setIsVerified(true);
      }
    } catch (e) {
      console.warn('Erreur lecture sessionStorage:', e);
    } finally {
      setChecking(false);
    }
  }, []);

  if (checking) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d017a] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
          <span className="text-sm font-medium tracking-wide">Vérification de l'accès...</span>
        </div>
      </div>
    );
  }

  if (!isVerified) {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden bg-[#0d017a]">
        <EmailPinModal
          onSuccess={(credential) => {
            try {
              sessionStorage.setItem('email_pin_verified', 'true');
              if (credential) {
                sessionStorage.setItem('project_session', JSON.stringify({
                  nameUser: credential.name_user || credential.nameUser || 'Admin',
                  role: credential.role || 'Member',
                  authenticatedAt: new Date().toISOString(),
                }));
              }
            } catch (e) {
              console.warn('Erreur ecriture sessionStorage:', e);
            }
            setIsVerified(true);
          }}
          onCancel={() => {
            navigate('/');
          }}
        />
      </div>
    );
  }

  return (
    <>
      {children}

      {isSessionLocked && (
        <SessionPinLockModal
          pinType="email"
          title="Session Email verrouillée"
          onSuccess={() => {
            setIsSessionLocked(false);
            resetTimer();
          }}
          onCancel={() => {
            setIsSessionLocked(false);
            try {
              sessionStorage.removeItem('email_pin_verified');
            } catch {}
            setIsVerified(false);
            navigate('/');
          }}
        />
      )}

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

export default EmailPinGuard;
