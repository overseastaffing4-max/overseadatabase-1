// src/components/admin/ProjectPinGuard.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { SessionPinLockModal } from '../common/SessionPinLockModal';
import { useSessionLock } from '../../hooks/useSessionLock';
import { INACTIVITY_STORAGE_KEYS } from '../../hooks/useInactivityTimer';
import AutoLockCountdownModal from '../common/AutoLockCountdownModal';

interface ProjectPinGuardProps {
  children: React.ReactNode;
}

export function ProjectPinGuard({ children }: ProjectPinGuardProps) {
  const [isVerified, setIsVerified] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  // Inactivity lock hook
  const { isLocked, isWarning, secondsRemaining, unlock, resetTimer, lockNow } = useSessionLock({
    enabled: isVerified,
    storageKey: INACTIVITY_STORAGE_KEYS.PROJECTS,
    defaultMinutes: 5,
  });

  // Initial verification check
  useEffect(() => {
    try {
      const verified =
        sessionStorage.getItem('project_page_pin_verified') ||
        sessionStorage.getItem('project_pin_verified');
      if (verified === 'true') setIsVerified(true);
    } catch {}
    setChecking(false);
  }, []);

  // Listen for manual lock events
  useEffect(() => {
    const handleManualLock = () => {
      try {
        sessionStorage.removeItem('project_page_pin_verified');
        sessionStorage.removeItem('project_pin_verified');
      } catch {}
      setIsVerified(false);
    };
    window.addEventListener('project_lock', handleManualLock);
    window.addEventListener('project-settings-lock', handleManualLock);
    return () => {
      window.removeEventListener('project_lock', handleManualLock);
      window.removeEventListener('project-settings-lock', handleManualLock);
    };
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d017a] text-white">
        <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
          <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
          <span className="text-sm font-medium">Checking access...</span>
        </div>
      </div>
    );
  }

  // CAS 1 : First visit / unauthenticated -> SessionPinLockModal alone (bg-[#0d017a])
  if (!isVerified) {
    return (
      <SessionPinLockModal
        pinType="project"
        isInitialAuth={true}
        title="Project Access"
        onSuccess={() => {
          try {
            sessionStorage.setItem('project_page_pin_verified', 'true');
            sessionStorage.setItem('project_pin_verified', 'true');
          } catch {}
          setIsVerified(true);
        }}
        onCancel={() => {
          navigate('/');
        }}
      />
    );
  }

  // CAS 2 : Authenticated -> children mounted + overlay PIN if inactive
  return (
    <>
      {children}
      {isLocked && (
        <SessionPinLockModal
          pinType="project"
          title="Session locked"
          onSuccess={unlock}
          onCancel={unlock}
        />
      )}
      {isWarning && !isLocked && (
        <AutoLockCountdownModal
          isOpen={isWarning}
          secondsRemaining={secondsRemaining}
          onStayLoggedIn={resetTimer}
          onLockNow={lockNow}
          totalCountdown={30}
        />
      )}
    </>
  );
}

export default ProjectPinGuard;
