import { useState, useEffect } from 'react';

const STORAGE_KEY = 'followup_language';
const EVENT_KEY = 'followup_language_changed';

export function useLanguageSync() {
  const [language, setLanguage] = useState<'FR' | 'EN'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'FR' || saved === 'EN') return saved;
    } catch {}
    return 'EN';
  });

  useEffect(() => {
    const handler = (e: StorageEvent | CustomEvent) => {
      let newLang: 'FR' | 'EN' | null = null;
      if (e instanceof StorageEvent && e.key === STORAGE_KEY) {
        if (e.newValue === 'FR' || e.newValue === 'EN') newLang = e.newValue as 'FR' | 'EN';
      } else if (e instanceof CustomEvent) {
        if (e.detail === 'FR' || e.detail === 'EN') newLang = e.detail;
      }
      if (newLang) setLanguage(newLang);
    };
    window.addEventListener('storage', handler);
    window.addEventListener(EVENT_KEY, handler as EventListener);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener(EVENT_KEY, handler as EventListener);
    };
  }, []);

  return language;
}
