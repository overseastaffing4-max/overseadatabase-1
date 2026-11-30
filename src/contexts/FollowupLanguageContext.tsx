import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Language = 'FR' | 'EN';

interface FollowupLanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (fr: string, en: string) => string;
}

const FollowupLanguageContext = createContext<FollowupLanguageContextValue | undefined>(undefined);

const STORAGE_KEY = 'followup_language';
const EVENT_KEY = 'followup_language_changed';

export function FollowupLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'FR' || saved === 'EN') return saved;
    } catch {}
    return 'EN';
  });

  // Listen to changes from other instances or portals
  useEffect(() => {
    const handler = (e: StorageEvent | CustomEvent) => {
      let newLang: Language | null = null;
      if (e instanceof StorageEvent && e.key === STORAGE_KEY) {
        const val = e.newValue;
        if (val === 'FR' || val === 'EN') newLang = val;
      } else if (e instanceof CustomEvent) {
        const detail = (e as CustomEvent).detail;
        if (detail === 'FR' || detail === 'EN') newLang = detail;
      }
      if (newLang) setLanguageState(newLang);
    };
    window.addEventListener('storage', handler);
    window.addEventListener(EVENT_KEY, handler as EventListener);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener(EVENT_KEY, handler as EventListener);
    };
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try { localStorage.setItem(STORAGE_KEY, lang); } catch {}
    try { window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: lang })); } catch {}
  };

  const t = (fr: string, en: string) => (language === 'FR' ? fr : en);

  return (
    <FollowupLanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </FollowupLanguageContext.Provider>
  );
}

export function useFollowupLanguage() {
  const ctx = useContext(FollowupLanguageContext);
  if (!ctx) {
    // Fallback for portals outside provider tree: read directly from localStorage
    const getStoredLanguage = (): Language => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'FR' || saved === 'EN') return saved;
      } catch {}
      return 'EN';
    };
    const lang = getStoredLanguage();
    return {
      language: lang,
      setLanguage: (l: Language) => {
        try { localStorage.setItem(STORAGE_KEY, l); } catch {}
        try { window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: l })); } catch {}
      },
      t: (fr: string, en: string) => (lang === 'FR' ? fr : en),
    };
  }
  return ctx;
}
