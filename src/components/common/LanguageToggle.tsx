import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../../LanguageContext';

interface LanguageToggleProps {
  className?: string;
  variant?: 'compact' | 'full' | 'pill';
}

export default function LanguageToggle({
  className = '',
  variant = 'pill',
}: LanguageToggleProps) {
  const { language, setLanguage } = useLanguage();

  const handleToggle = () => {
    setLanguage(language === 'EN' ? 'FR' : 'EN');
  };

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
          language === 'EN'
            ? 'bg-[#110195]/10 dark:bg-[#110195]/30 text-[#110195] dark:text-[#FC9905] border-[#110195]/30'
            : 'bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
        } ${className}`}
        title={`Changer de langue (Actuelle: ${language})`}
      >
        <Languages className="w-3.5 h-3.5" />
        <span>{language === 'EN' ? '🇺🇸 EN' : '🇫🇷 FR'}</span>
      </button>
    );
  }

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 shadow-2xs select-none ${className}`}
    >
      <button
        type="button"
        onClick={() => setLanguage('EN')}
        className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
          language === 'EN'
            ? 'bg-white dark:bg-[#110195] text-[#110195] dark:text-white shadow-xs scale-102 font-black'
            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
        }`}
      >
        <span>🇺🇸</span>
        <span>EN</span>
      </button>

      <button
        type="button"
        onClick={() => setLanguage('FR')}
        className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
          language === 'FR'
            ? 'bg-white dark:bg-[#110195] text-[#110195] dark:text-white shadow-xs scale-102 font-black'
            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
        }`}
      >
        <span>🇫🇷</span>
        <span>FR</span>
      </button>
    </div>
  );
}
