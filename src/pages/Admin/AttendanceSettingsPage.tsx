// src/pages/Admin/AttendanceSettingsPage.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Settings, History, ShieldCheck, LogOut, Lock } from 'lucide-react';
import AttendanceConfigTab from '../../components/admin/attendance/settings/AttendanceConfigTab';
import AttendanceAdminTab from '../../components/admin/attendance/settings/AttendanceAdminTab';
import AttendanceHistoryTab from '../../components/admin/attendance/settings/AttendanceHistoryTab';
import { ATTENDANCE_SETTINGS_SESSION_KEY } from '../../components/admin/attendance/AttendanceSettingsPinGuard';

type TabKey = 'config' | 'admin' | 'history';

function normalizeAttendanceRole(role?: string | null): 'Super Admin' | 'Admin' | 'Member' | '' {
  const low = String(role || '').trim().toLowerCase();
  if (!low) return '';
  if (['super admin', 'supreme admin', 'superadmin', 'principal', 'supreme'].includes(low)) return 'Super Admin';
  if (low === 'admin' || low === 'super') return 'Admin';
  return 'Member';
}

export default function AttendanceSettingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('config');
  const navigate = useNavigate();

  const session = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(ATTENDANCE_SETTINGS_SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  })();

  const adminName = String(session?.nameUser || '').trim();
  const normalizedRole = normalizeAttendanceRole(session?.role);
  const isSuperAdmin = normalizedRole === 'Super Admin';
  const isAdmin = normalizedRole === 'Admin';
  const isAuthorized = isSuperAdmin || isAdmin;

  const handleLockSettings = () => {
    try {
      sessionStorage.removeItem(ATTENDANCE_SETTINGS_SESSION_KEY);
    } catch {}
    window.dispatchEvent(new Event('attendance_settings_lock'));
    navigate('/attendance');
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#0F172A] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#1E293B] rounded-3xl p-8 border border-rose-200 dark:border-rose-900/50 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Accès refusé</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Seuls les comptes Super Admin et Admin peuvent accéder aux paramètres Attendance.
          </p>
          <Link
            to="/attendance"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#110195] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à Attendance
          </Link>
        </div>
      </div>
    );
  }

  const tabs: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: 'config', label: 'Configuration', icon: Clock },
    { key: 'admin', label: 'Admin', icon: Settings },
    { key: 'history', label: 'History', icon: History },
  ];

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0]">
      {/* HERO */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-10 pb-10 md:pt-14 md:pb-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <Link
              to="/attendance"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à Attendance
            </Link>

            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/15 border border-white/20 text-white text-xs font-semibold backdrop-blur-sm">
                <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
                <span>{adminName || 'Admin'}</span>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider">
                  {normalizedRole}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLockSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-white border border-rose-300/30 text-xs font-bold transition-colors cursor-pointer backdrop-blur-sm"
                title="Verrouiller et quitter"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Verrouiller</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
              <Settings className="w-7 h-7 text-[#FC9905]" />
            </div>
            <div>
              <h1 className="text-2xl md:text-4xl font-display font-bold text-white leading-tight">
                Attendance Settings
              </h1>
              <p className="text-sm md:text-base text-white/85 font-light mt-1">
                Configuration du module de pointage
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-gray-200 dark:border-gray-800 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-[#110195] text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        {activeTab === 'config' && <AttendanceConfigTab adminName={adminName} />}
        {activeTab === 'admin' && <AttendanceAdminTab adminName={adminName} isSuperAdmin={isSuperAdmin} />}
        {activeTab === 'history' && <AttendanceHistoryTab />}
      </main>
    </div>
  );
}
