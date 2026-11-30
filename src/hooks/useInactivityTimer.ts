// src/hooks/useInactivityTimer.ts
import { useState, useEffect, useRef, useCallback } from 'react';

export const INACTIVITY_STORAGE_KEYS = {
  PROJECTS: 'project_directory_inactivity_minutes',
  REGISTER: 'register_inactivity_minutes',
  ATTENDANCE: 'attendance_inactivity_minutes',
  FOLLOWUP: 'followup_inactivity_timer',
  EMAIL: 'email_inactivity_timer',
} as const;

export interface InactivityTimerOptions {
  storageKey: string;
  defaultMinutes?: number;
  onTimeout: () => void;
  enabled?: boolean;
  countdownSeconds?: number;
}

export interface UseInactivityTimerReturn {
  isWarning: boolean;
  secondsRemaining: number;
  resetTimer: () => void;
}

/**
 * Get configured inactivity timeout in minutes (0 means disabled).
 */
export function getInactivityMinutes(storageKey: string, defaultMinutes = 5): number {
  try {
    const val = localStorage.getItem(storageKey);
    if (val === null || val === undefined) return defaultMinutes;
    if (val === 'never' || val === 'off' || val === '0') return 0;
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? defaultMinutes : parsed;
  } catch {
    return defaultMinutes;
  }
}

/**
 * Set configured inactivity timeout in minutes (or 'never' to disable).
 */
export function setInactivityMinutes(storageKey: string, minutes: number | 'never'): void {
  try {
    localStorage.setItem(storageKey, String(minutes));
    window.dispatchEvent(
      new CustomEvent('inactivity_settings_changed', {
        detail: { storageKey, minutes },
      })
    );
  } catch (e) {
    console.warn('Failed to set inactivity timeout in localStorage:', e);
  }
}

/**
 * Hook to automatically trigger a timeout action after a period of user inactivity,
 * with a 30-second interactive countdown warning prior to locking.
 */
export function useInactivityTimer({
  storageKey,
  defaultMinutes = 5,
  onTimeout,
  enabled = true,
  countdownSeconds = 30,
}: InactivityTimerOptions): UseInactivityTimerReturn {
  const [isWarning, setIsWarning] = useState<boolean>(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(countdownSeconds);

  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lockTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const clearAllTimers = useCallback(() => {
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
    if (lockTimerRef.current) {
      clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const checkAndSchedule = useCallback(() => {
    clearAllTimers();

    if (!enabled) {
      setIsWarning(false);
      setSecondsRemaining(countdownSeconds);
      return;
    }

    const minutes = getInactivityMinutes(storageKey, defaultMinutes);
    if (minutes <= 0) {
      // 0 = disabled / never
      setIsWarning(false);
      return;
    }

    const totalMs = minutes * 60 * 1000;
    // Warning threshold (30 seconds, or slightly less if total timeout is very small)
    const warningMs = Math.min(countdownSeconds * 1000, totalMs > 15000 ? totalMs - 5000 : totalMs * 0.5);
    const timeUntilWarning = totalMs - warningMs;

    const elapsed = Date.now() - lastActivityRef.current;
    const remainingUntilLock = totalMs - elapsed;

    if (remainingUntilLock <= 0) {
      // Time is up, lock now!
      setIsWarning(false);
      onTimeoutRef.current();
      return;
    }

    if (remainingUntilLock <= warningMs) {
      // We are in the 30-second warning zone!
      setIsWarning(true);
      const secs = Math.max(1, Math.ceil(remainingUntilLock / 1000));
      setSecondsRemaining(secs);

      // Start 1-second countdown ticking interval
      countdownIntervalRef.current = setInterval(() => {
        const curElapsed = Date.now() - lastActivityRef.current;
        const curRemaining = totalMs - curElapsed;
        const curSecs = Math.max(0, Math.ceil(curRemaining / 1000));
        setSecondsRemaining(curSecs);

        if (curRemaining <= 0) {
          clearAllTimers();
          setIsWarning(false);
          onTimeoutRef.current();
        }
      }, 1000);

      // Final lock timer backup
      lockTimerRef.current = setTimeout(() => {
        clearAllTimers();
        setIsWarning(false);
        onTimeoutRef.current();
      }, remainingUntilLock);
    } else {
      // Normal activity zone before warning
      setIsWarning(false);
      setSecondsRemaining(countdownSeconds);

      const delayToWarning = Math.max(100, timeUntilWarning - elapsed);
      warningTimerRef.current = setTimeout(() => {
        checkAndSchedule();
      }, delayToWarning);
    }
  }, [clearAllTimers, enabled, storageKey, defaultMinutes, countdownSeconds]);

  const recordActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIsWarning(false);
    setSecondsRemaining(countdownSeconds);
    checkAndSchedule();
  }, [checkAndSchedule, countdownSeconds]);

  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setIsWarning(false);
      return;
    }

    lastActivityRef.current = Date.now();
    checkAndSchedule();

    // Throttled activity handler so high-frequency mouse movements don't cause lag
    let throttleTimer: NodeJS.Timeout | null = null;
    const handleUserInteraction = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        recordActivity();
      }, 500);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndSchedule();
      }
    };

    const handleFocus = () => {
      checkAndSchedule();
    };

    const handleSettingsChanged = (e: any) => {
      if (!e.detail || e.detail.storageKey === storageKey) {
        lastActivityRef.current = Date.now();
        checkAndSchedule();
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        lastActivityRef.current = Date.now();
        checkAndSchedule();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((evt) => {
      window.addEventListener(evt, handleUserInteraction, { passive: true });
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('inactivity_settings_changed', handleSettingsChanged);
    window.addEventListener('storage', handleStorage);

    return () => {
      clearAllTimers();
      if (throttleTimer) {
        clearTimeout(throttleTimer);
      }
      events.forEach((evt) => {
        window.removeEventListener(evt, handleUserInteraction);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('inactivity_settings_changed', handleSettingsChanged);
      window.removeEventListener('storage', handleStorage);
    };
  }, [enabled, checkAndSchedule, recordActivity, storageKey, clearAllTimers]);

  return {
    isWarning,
    secondsRemaining,
    resetTimer: recordActivity,
  };
}
