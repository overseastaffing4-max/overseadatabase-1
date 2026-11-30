// src/hooks/useSpeechSynthesis.ts
import { useState, useEffect, useRef, useCallback } from 'react';

interface UseSpeechSynthesisOptions {
  lang?: string;         // default 'en-US'
  rate?: number;         // default 0.9
  pitch?: number;        // default 1
  volume?: number;       // default 1
}

interface SpeechSynthesisState {
  supported: boolean;
  speaking: boolean;
  voiceReady: boolean;
  error: string | null;
}

export function useSpeechSynthesis(options: UseSpeechSynthesisOptions = {}) {
  const { lang = 'en-US', rate = 0.9, pitch = 1, volume = 1 } = options;

  const [state, setState] = useState<SpeechSynthesisState>({
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    speaking: false,
    voiceReady: false,
    error: null,
  });

  const preferredVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  // Load voices (may be async in Chrome)
  useEffect(() => {
    if (!state.supported) return;

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) return;

      // Priority: en-US female, then en-US any, then en-GB, then first English
      const enUS = voices.filter(v => v.lang === 'en-US' || v.lang === 'en_US');
      const enGB = voices.filter(v => v.lang === 'en-GB' || v.lang === 'en_GB');
      const enAny = voices.filter(v => v.lang.toLowerCase().startsWith('en'));

      const preferred =
        enUS.find(v => /female|samantha|victoria|karen|zira/i.test(v.name)) ||
        enUS[0] ||
        enGB.find(v => /female|kate|serena/i.test(v.name)) ||
        enGB[0] ||
        enAny[0] ||
        null;

      preferredVoiceRef.current = preferred;
      setState(s => ({ ...s, voiceReady: true }));
    };

    // Try immediately
    pickVoice();

    // Chrome loads voices async
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }

    return () => {
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [state.supported]);

  const speak = useCallback((text: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!state.supported) {
        const err = 'Speech synthesis not supported in this browser.';
        setState(s => ({ ...s, error: err }));
        reject(new Error(err));
        return;
      }
      if (!text || !text.trim()) {
        resolve();
        return;
      }

      // Cancel any pending utterance
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;

      if (preferredVoiceRef.current) {
        utterance.voice = preferredVoiceRef.current;
      }

      utterance.onstart = () => {
        setState(s => ({ ...s, speaking: true, error: null }));
      };

      utterance.onend = () => {
        setState(s => ({ ...s, speaking: false }));
        resolve();
      };

      utterance.onerror = (e) => {
        // 'interrupted' and 'canceled' are expected when we cancel
        if (e.error === 'interrupted' || e.error === 'canceled') {
          setState(s => ({ ...s, speaking: false }));
          resolve();
          return;
        }
        setState(s => ({ ...s, speaking: false, error: e.error || 'Speech error' }));
        reject(new Error(e.error || 'Speech error'));
      };

      // Small delay to ensure cancel() completes
      setTimeout(() => {
        window.speechSynthesis.speak(utterance);
      }, 60);
    });
  }, [state.supported, lang, rate, pitch, volume]);

  const cancel = useCallback(() => {
    if (state.supported) {
      window.speechSynthesis.cancel();
      setState(s => ({ ...s, speaking: false }));
    }
  }, [state.supported]);

  // Cancel on unmount
  useEffect(() => {
    return () => {
      if (state.supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [state.supported]);

  return {
    supported: state.supported,
    speaking: state.speaking,
    voiceReady: state.voiceReady,
    error: state.error,
    speak,
    cancel,
  };
}
