// src/components/admin/email/settings/EmailSettingsAuthGuard.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmailSettingsAuthModal } from './EmailSettingsAuthModal';
import { SessionPinLockModal } from '../../../common/SessionPinLockModal';
import { Loader2 } from 'lucide-react';
import { useInactivityTimer, INACTIVITY_STORAGE_KEYS } from '../../../../hooks/useInactivityTimer';
import AutoLockCountdownModal from '../../../common/AutoLockCountdownModal';
import { supabase } from '../../../../lib/supabase';

interface EmailSettingsAuthGuardProps {
  children: React.ReactNode;
}

export function EmailSettingsAuthGuard({ children }: EmailSettingsAuthGuardProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const [customInactivityMinutes, setCustomInactivityMinutes] = useState<number>(5);
  const navigate = useNavigate();

  const session = (() => {
    try {
      const raw = sessionStorage.getItem('email_settings_session');
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  })();
  const userEmail = session?.nameUser || session?.email || '';

  useEffect(() => {
    const fetchUserInactivity = async () => {
      if (!userEmail) return;
      try {
        const { data } = await supabase
          .from('email_user_inactivity')
          .select('inactivity_minutes')
          .eq('user_email', userEmail.toLowerCase().trim())
          .maybeSingle();
        if (data && typeof data.inactivity_minutes === 'number') {
          setCustomInactivityMinutes(data.inactivity_minutes);
        }
      } catch (err) {
        console.warn('Erreur chargement inactivité utilisateur:', err);
      }
    };
    fetchUserInactivity();
  }, [userEmail]);

  const { isWarning, secondsRemaining, resetTimer } = useInactivityTimer({
    storageKey: INACTIVITY_STORAGE_KEYS.EMAIL,
    defaultMinutes: customInactivityMinutes > 0 ? customInactivityMinutes : 5,
    countdownSeconds: 30,
    enabled: isAuthenticated && !isSessionLocked && customInactivityMinutes > 0,
    onTimeout: () => {
      setIsSessionLocked(true);
    },
  });

  useEffect(() => {
    const handleLockEvent = () => {
      setIsSessionLocked(true);
    };

    window.addEventListener('email-settings-lock', handleLockEvent);
    return () => window.removeEventListener('email-settings-lock', handleLockEvent);
  }, []);

  useEffect(() => {
    try {
      const auth = sessionStorage.getItem('email_settings_authenticated');
      if (auth === 'true') {
        setIsAuthenticated(true);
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

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden bg-[#0d017a]">
        <EmailSettingsAuthModal
          onSuccess={() => {
            try {
              sessionStorage.setItem('email_settings_authenticated', 'true');
            } catch (e) {
              console.warn('Erreur ecriture sessionStorage:', e);
            }
            setIsAuthenticated(true);
          }}
          onCancel={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/email');
            }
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
          title="Session Email Settings verrouillée"
          onSuccess={() => {
            setIsSessionLocked(false);
            resetTimer();
          }}
          onCancel={() => {
            setIsSessionLocked(false);
            try {
              sessionStorage.removeItem('email_settings_authenticated');
              sessionStorage.removeItem('email_settings_session');
            } catch {}
            setIsAuthenticated(false);
            navigate('/email');
          }}
        />
      )}

      <AutoLockCountdownModal
        isOpen={isWarning && !isSessionLocked && customInactivityMinutes > 0}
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

export default EmailSettingsAuthGuard;
