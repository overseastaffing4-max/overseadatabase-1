// src/components/admin/followup/settings/FollowupConfigTab.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, MessageSquare, ClipboardList, Video, Lock, Eye, EyeOff,
  Check, ShieldCheck, RefreshCw, CheckCircle2, AlertCircle, Settings,
  Zap,
} from 'lucide-react';
import { siteService } from '../../../../services/siteService';
import InactivitySettingsCard from '../../../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../../../hooks/useInactivityTimer';

interface FollowupConfigTabProps {
  currentAdminEmail?: string;
}

export function FollowupConfigTab({ currentAdminEmail }: FollowupConfigTabProps) {
  const navigate = useNavigate();

  // PIN states
  const [currentPin, setCurrentPin] = useState<string>('0000');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [loadingPin, setLoadingPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);

  // Load PIN
  const loadData = async () => {
    setLoadingPin(true);
    try {
      const pin = await siteService.getFollowupPin();
      setCurrentPin(pin || '0000');
    } catch (err) {
      console.warn('Erreur chargement followup PIN:', err);
    } finally {
      setLoadingPin(false);
      setSessionUnlocked(sessionStorage.getItem('followup_pin_verified') === 'true');
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);

    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanNew) {
      setPinFeedback({ type: 'error', message: 'Please enter a new PIN code.' });
      return;
    }
    if (cleanNew.length < 4) {
      setPinFeedback({ type: 'error', message: 'PIN code must contain at least 4 characters.' });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPinFeedback({ type: 'error', message: 'PIN codes do not match.' });
      return;
    }

    setSavingPin(true);
    try {
      const result = await siteService.updateFollowupPin(cleanNew, currentAdminEmail);
      if (result.success) {
        setCurrentPin(cleanNew);
        setNewPin('');
        setConfirmPin('');
        sessionStorage.setItem('followup_pin_verified', 'true');
        setSessionUnlocked(true);
        setPinFeedback({
          type: 'success',
          message: result.warning
            ? `PIN saved successfully! (${result.warning})`
            : 'Follow-up PIN code updated successfully.',
        });
      } else {
        setPinFeedback({ type: 'error', message: result.error || 'Error updating PIN code.' });
      }
    } catch (err: any) {
      setPinFeedback({ type: 'error', message: err?.message || 'Unexpected error.' });
    } finally {
      setSavingPin(false);
    }
  };

  const handleResetSession = () => {
    sessionStorage.removeItem('followup_pin_verified');
    setSessionUnlocked(false);
    setPinFeedback({
      type: 'success',
      message: 'Session locked. PIN will be required on your next visit.',
    });
  };

  const handleNavigate = (path: string, query?: string) => {
    navigate(`${path}${query ? `?${query}` : ''}`);
  };

  const quickActions = [
    {
      label: 'New Follow-up',
      description: 'Create a new follow-up',
      icon: Plus,
      color: 'from-[#110195] to-[#2A17B8]',
      onClick: () => handleNavigate('/followup', 'action=add-followup'),
    },
    {
      label: 'Add Message',
      description: 'Add a message',
      icon: MessageSquare,
      color: 'from-emerald-500 to-emerald-600',
      onClick: () => handleNavigate('/followup', 'action=add-message'),
    },
    {
      label: 'Add Assessment',
      description: 'Schedule an assessment',
      icon: ClipboardList,
      color: 'from-[#FC9905] to-orange-600',
      onClick: () => handleNavigate('/followup', 'action=add-assessment'),
    },
    {
      label: 'Add Interview',
      description: 'Schedule an interview',
      icon: Video,
      color: 'from-purple-500 to-purple-600',
      onClick: () => handleNavigate('/followup', 'action=add-interview'),
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* ===== TOP HEADER CARD ===== */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#FC9905] text-white flex items-center justify-center shadow-md shadow-indigo-950/20 shrink-0">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>Follow-up Configuration</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-[#110195] dark:text-blue-300 font-bold font-sans">
                site.followup_pin
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
              Creation shortcuts, PIN protection, and Follow-up module settings.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loadingPin}
          className="self-start md:self-auto px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 text-[#FC9905] ${loadingPin ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* ===== QUICK ACTIONS ===== */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm">
        <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Zap className="w-5 h-5 text-[#FC9905]" />
          <h3 className="font-bold text-lg text-gray-900 dark:text-white">
            Quick Actions
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                onClick={action.onClick}
                className="group p-5 rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/40 hover:bg-white dark:hover:bg-gray-800 hover:border-[#FC9905] hover:shadow-md transition-all flex flex-col items-start text-left gap-3 cursor-pointer"
              >
                <div className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${action.color} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-gray-900 dark:text-white">
                    {action.label}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {action.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== PIN MANAGEMENT ===== */}
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />

          <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-[#FC9905]" />
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Follow-up Module PIN Code
              </h3>
            </div>
            <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Active</span>
            </span>
          </div>

          {/* Current PIN Display */}
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-800 mb-6 flex items-center justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400 block">
                Currently Configured PIN Code
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-mono text-xl font-bold tracking-widest text-[#110195] dark:text-[#FC9905]">
                  {showCurrentPin ? currentPin : '••••'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCurrentPin(!showCurrentPin)}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded cursor-pointer"
                >
                  {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-gray-400 block">Source</span>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                site.followup_pin
              </span>
            </div>
          </div>

          {/* Feedback */}
          <AnimatePresence>
            {pinFeedback && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className={`p-4 rounded-2xl mb-6 text-xs font-medium border flex items-start gap-3 ${
                  pinFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                {pinFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <p className="font-semibold flex-1">{pinFeedback.message}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form */}
          <form onSubmit={handleSavePin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                New PIN Code
              </label>
              <div className="relative">
                <input
                  type={showNewPin ? 'text' : 'password'}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="e.g. 1234"
                  maxLength={10}
                  className="w-full pl-4 pr-12 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPin(!showNewPin)}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Confirm New PIN Code
              </label>
              <input
                type={showNewPin ? 'text' : 'password'}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Confirm new PIN"
                maxLength={10}
                className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-mono text-base outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>

            <button
              type="submit"
              disabled={savingPin || !newPin.trim()}
              className="w-full py-3.5 px-5 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold rounded-xl text-sm shadow-md shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
            >
              {savingPin ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save new PIN code</span>
                </>
              )}
            </button>
          </form>

          {/* Session Management */}
          <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                Current Session Status
              </span>
              <span className="text-[11px] text-gray-400 block">
                {sessionUnlocked
                  ? 'Session unlocked.'
                  : 'Session locked (PIN required).'}
              </span>
            </div>

            {sessionUnlocked && (
              <button
                type="button"
                onClick={handleResetSession}
                className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock my session</span>
              </button>
            )}
          </div>
        </div>

        {/* INACTIVITY SETTINGS */}
        <InactivitySettingsCard
          storageKey={INACTIVITY_STORAGE_KEYS.FOLLOWUP}
          moduleName="Follow-up Module (/followup)"
          defaultMinutes={5}
        />
      </div>
    </div>
  );
}

export default FollowupConfigTab;
