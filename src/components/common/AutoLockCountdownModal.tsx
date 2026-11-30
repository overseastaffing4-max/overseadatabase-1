// src/components/common/AutoLockCountdownModal.tsx
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, Lock, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../LanguageContext';

export interface AutoLockCountdownModalProps {
  isOpen: boolean;
  secondsRemaining: number;
  onStayLoggedIn: () => void;
  onLockNow?: () => void;
  totalCountdown?: number;
}

export default function AutoLockCountdownModal({
  isOpen,
  secondsRemaining,
  onStayLoggedIn,
  onLockNow,
  totalCountdown = 30,
}: AutoLockCountdownModalProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  if (!isOpen) return null;

  // Calculate percentage of progress for countdown circle
  const progressPercent = Math.max(0, Math.min(100, (secondsRemaining / totalCountdown) * 100));
  const strokeDashoffset = 283 - (283 * progressPercent) / 100; // 2 * PI * 45 ≈ 283

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md transition-all duration-300">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 16 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-amber-200/60 dark:border-amber-800/60 overflow-hidden text-center"
        >
          {/* Top gradient accent line */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#FC9905] via-amber-400 to-[#110195]" />

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider mb-5 border border-amber-500/20 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#FC9905] animate-ping" />
            <span>{isFr ? 'Inactivité Détectée' : 'Inactivity Detected'}</span>
          </div>

          {/* Animated Circular Countdown Timer */}
          <div className="relative w-28 h-28 mx-auto mb-5 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
              {/* Background circle */}
              <circle
                cx="50"
                cy="50"
                r="44"
                className="stroke-gray-100 dark:stroke-gray-800"
                strokeWidth="7"
                fill="transparent"
              />
              {/* Animated Progress circle */}
              <circle
                cx="50"
                cy="50"
                r="44"
                className="stroke-[#FC9905] transition-all duration-1000 ease-linear"
                strokeWidth="7"
                strokeDasharray="276"
                strokeDashoffset={276 - (276 * progressPercent) / 100}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>

            {/* Centered Numbers */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-3xl font-extrabold text-[#110195] dark:text-white tracking-tight">
                {secondsRemaining}
              </span>
              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
                {isFr ? 'sec' : 'sec'}
              </span>
            </div>
          </div>

          {/* Heading */}
          <h3 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight mb-2">
            {isFr ? 'Verrouillage Imminent' : 'Auto-Lock Imminent'}
          </h3>

          {/* Description */}
          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
            {isFr ? (
              <>
                Votre session sera automatiquement verrouillée dans{' '}
                <span className="font-bold text-[#FC9905]">{secondsRemaining} secondes</span> en raison
                d'inactivité.
              </>
            ) : (
              <>
                Your session will be automatically locked in{' '}
                <span className="font-bold text-[#FC9905]">{secondsRemaining} seconds</span> due to
                inactivity.
              </>
            )}
          </p>

          {/* Action Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onStayLoggedIn}
              className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] active:scale-[0.99] transition-all shadow-md shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2 text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isFr ? 'Rester connecté' : 'Stay Logged In'}</span>
            </button>

            {onLockNow && (
              <button
                type="button"
                onClick={onLockNow}
                className="w-full py-2.5 px-4 rounded-xl font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isFr ? 'Verrouiller maintenant' : 'Lock Now'}</span>
              </button>
            )}
          </div>

          {/* Subtext info */}
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-4">
            {isFr
              ? 'Déplacez la souris ou touchez l’écran pour continuer'
              : 'Move your mouse or touch the screen to continue'}
          </p>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
