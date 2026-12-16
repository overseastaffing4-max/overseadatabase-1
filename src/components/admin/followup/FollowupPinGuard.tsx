import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FollowupPinModal } from './FollowupPinModal';
import { SessionPinLockModal } from '../../common/SessionPinLockModal';
import { Loader2 } from 'lucide-react';
import { useInactivityTimer, INACTIVITY_STORAGE_KEYS } from '../../../hooks/useInactivityTimer';
import AutoLockCountdownModal from '../../common/AutoLockCountdownModal';
import { siteService } from '../../../services/siteService';

interface FollowupPinGuardProps {
  children: React.ReactNode;
}

export function FollowupPinGuard({ children }: FollowupPinGuardProps) {
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const navigate = useNavigate();

  // Inactivity auto-lock timer for Followup (locks with PIN without wiping session)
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
    const handleLockEvent = () => {
      setIsSessionLocked(true);
    };

    window.addEventListener('followup_lock', handleLockEvent);
    return () => window.removeEventListener('followup_lock', handleLockEvent);
  }, []);

  useEffect(() => {
    try {
      const verified = sessionStorage.getItem('followup_pin_verified');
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
        <FollowupPinModal
          onSuccess={() => {
            try {
              sessionStorage.setItem('followup_pin_verified', 'true');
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

      {/* Modal de déverrouillage PIN suite à inactivité (vérifié via site.followup_pin) */}
      {isSessionLocked && (
        <SessionPinLockModal
          pinType="followup"
          title="Session Follow-up verrouillée"
          customVerify={async (pin) => {
            const storedPin = await siteService.getFollowupPin();
            return siteService.verifyPin(pin, storedPin);
          }}
          onSuccess={() => {
            setIsSessionLocked(false);
            resetTimer();
          }}
          onCancel={() => {
            setIsSessionLocked(false);
            try {
              sessionStorage.removeItem('followup_pin_verified');
            } catch {}
            setIsVerified(false);
            navigate('/');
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

export default FollowupPinGuard;
