// src/hooks/useSessionLock.ts
import { useState, useEffect, useCallback } from 'react';
import { useInactivityTimer, INACTIVITY_STORAGE_KEYS } from './useInactivityTimer';

interface UseSessionLockOptions {
  enabled: boolean;
  storageKey: string;
  defaultMinutes?: number;
  onLock?: () => void;
}

interface UseSessionLockReturn {
  isLocked: boolean;
  isWarning: boolean;
  secondsRemaining: number;
  unlock: () => void;
  resetTimer: () => void;
  lockNow: () => void;
}

/**
 * Hook réutilisable pour gérer le verrouillage de session après inactivité.
 * Ne supprime PAS la session — affiche juste un overlay PIN.
 */
export function useSessionLock({
  enabled,
  storageKey,
  defaultMinutes = 5,
  onLock,
}: UseSessionLockOptions): UseSessionLockReturn {
  const [isLocked, setIsLocked] = useState(false);

  const { isWarning, secondsRemaining, resetTimer } = useInactivityTimer({
    storageKey,
    defaultMinutes,
    countdownSeconds: 30,
    enabled: enabled && !isLocked,
    onTimeout: () => {
      setIsLocked(true);
      onLock?.();
    },
  });

  const unlock = useCallback(() => {
    setIsLocked(false);
    resetTimer();
  }, [resetTimer]);

  const lockNow = useCallback(() => {
    setIsLocked(true);
    onLock?.();
  }, [onLock]);

  // Écouter les événements de lock manuel
  useEffect(() => {
    const handleManualLock = () => setIsLocked(true);
    window.addEventListener('session-lock-all', handleManualLock);
    return () => window.removeEventListener('session-lock-all', handleManualLock);
  }, []);

  return {
    isLocked,
    isWarning,
    secondsRemaining,
    unlock,
    resetTimer,
    lockNow,
  };
}
