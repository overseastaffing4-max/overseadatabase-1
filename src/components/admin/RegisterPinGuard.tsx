import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { RegisterPinModal } from '../ui/RegisterPinModal';
import { SessionPinLockModal } from '../common/SessionPinLockModal';
import { Loader2 } from 'lucide-react';
import { INACTIVITY_STORAGE_KEYS } from '../../hooks/useInactivityTimer';
import { useSessionLock } from '../../hooks/useSessionLock';
import AutoLockCountdownModal from '../common/AutoLockCountdownModal';
import { siteService } from '../../services/siteService';

interface RegisterPinGuardProps {
  children: React.ReactNode;
}

export function RegisterPinGuard({ children }: RegisterPinGuardProps) {
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const navigate = useNavigate();

  const { isLocked, isWarning, secondsRemaining, unlock, resetTimer, lockNow } = useSessionLock({
    enabled: isVerified,
    storageKey: INACTIVITY_STORAGE_KEYS.REGISTER,
    defaultMinutes: 5,
  });

  // Listen for manual lock events
  useEffect(() => {
    const handleLockEvent = () => {
      lockNow();
    };
    window.addEventListener('admin_register_lock', handleLockEvent);
    return () => window.removeEventListener('admin_register_lock', handleLockEvent);
  }, [lockNow]);

  useEffect(() => {
    try {
      const verified = sessionStorage.getItem('admin_register_pin_verified') || sessionStorage.getItem('register_pin_verified');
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
        <RegisterPinModal
          onSuccess={() => {
            try {
              sessionStorage.setItem('admin_register_pin_verified', 'true');
              sessionStorage.setItem('register_pin_verified', 'true');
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

      {/* Modal de déverrouillage PIN suite à l'inactivité (vérifié via site.register_pin) */}
      {isLocked && (
        <SessionPinLockModal
          pinType="register"
          title="Employee Register Locked"
          customVerify={(pin) => siteService.verifyRegisterPin(pin)}
          onSuccess={unlock}
          onCancel={() => {
            try {
              sessionStorage.removeItem('admin_register_pin_verified');
              sessionStorage.removeItem('register_pin_verified');
            } catch {}
            setIsVerified(false);
            navigate('/');
          }}
        />
      )}

      {/* Compte à rebours avant verrouillage */}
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

export default RegisterPinGuard;
