// src/components/assessment/hooks/useAssessmentAntiCheat.ts
import { useEffect, useRef } from 'react';
import { supabase } from '../../../lib/supabase';

interface UseAntiCheatOptions {
  sessionId: string;
  enabled: boolean;
  onTabSwitch?: () => void;
}

export function useAssessmentAntiCheat({ sessionId, enabled, onTabSwitch }: UseAntiCheatOptions) {
  const lastVisibilityRef = useRef<boolean>(true);

  // 1. Tab switch detection + increment counter
  useEffect(() => {
    if (!enabled || !sessionId) return;

    const handleVisibility = async () => {
      if (document.hidden && lastVisibilityRef.current) {
        lastVisibilityRef.current = false;
        // Increment tab_switches in DB
        try {
          const { data } = await supabase
            .from('assessment_sessions')
            .select('tab_switches')
            .eq('id', sessionId)
            .single();
          const current = (data?.tab_switches || 0) + 1;
          await supabase
            .from('assessment_sessions')
            .update({ tab_switches: current })
            .eq('id', sessionId);
        } catch {}
        onTabSwitch?.();
      } else if (!document.hidden) {
        lastVisibilityRef.current = true;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [sessionId, enabled, onTabSwitch]);

  // 2. Block copy / cut / paste
  useEffect(() => {
    if (!enabled) return;
    const block = (e: Event) => e.preventDefault();
    document.addEventListener('copy', block);
    document.addEventListener('cut', block);
    document.addEventListener('paste', block);
    return () => {
      document.removeEventListener('copy', block);
      document.removeEventListener('cut', block);
      document.removeEventListener('paste', block);
    };
  }, [enabled]);

  // 3. Block right-click / context menu
  useEffect(() => {
    if (!enabled) return;
    const block = (e: Event) => e.preventDefault();
    document.addEventListener('contextmenu', block);
    return () => document.removeEventListener('contextmenu', block);
  }, [enabled]);

  // 4. Warn on page leave
  useEffect(() => {
    if (!enabled) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [enabled]);
}
