// src/components/admin/followup/settings/FollowupConfigTab.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, MessageSquare, ClipboardList, Video, Lock,
  ShieldCheck, Settings, Zap,
} from 'lucide-react';
import InactivitySettingsCard from '../../../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../../../hooks/useInactivityTimer';

interface FollowupConfigTabProps {
  currentAdminEmail?: string;
}

export function FollowupConfigTab({ currentAdminEmail: _currentAdminEmail }: FollowupConfigTabProps) {
  const navigate = useNavigate();
  const [sessionUnlocked, setSessionUnlocked] = useState(false);

  useEffect(() => {
    setSessionUnlocked(sessionStorage.getItem('followup_pin_verified') === 'true');
  }, []);

  const handleResetSession = () => {
    sessionStorage.removeItem('followup_pin_verified');
    setSessionUnlocked(false);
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
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold font-sans">
                project_credentials
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
              Creation shortcuts, unified PIN protection, and Follow-up module settings.
            </p>
          </div>
        </div>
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

          <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-[#FC9905]" />
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Unified Follow-up PIN Security
              </h3>
            </div>
            <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>project_credentials</span>
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-sm mb-6">
            <p className="font-semibold mb-1">Centralized PIN Authentication</p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
              Follow-up access is unified across the application through individual 6-digit team PINs in <code>project_credentials</code>.
              Manage members, PINs, and roles in the Admin tab.
            </p>
          </div>

          {/* Session Management */}
          <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
