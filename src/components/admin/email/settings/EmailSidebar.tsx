// src/components/admin/email/settings/EmailSidebar.tsx
import React from 'react';
import {
  Settings, KeyRound, Layers, ShieldCheck, ArrowLeft, LogOut, ChevronRight, X, Mail,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export type EmailSettingsTab = 'email' | 'pin' | 'history' | 'admin';

interface EmailSidebarProps {
  activeTab: EmailSettingsTab;
  onTabChange: (tab: EmailSettingsTab) => void;
  isMobileMenuOpen: boolean;
  onMobileMenuClose: () => void;
  adminEmail: string;
  adminRole: string;
  onLogout: () => void;
}

export function EmailSidebar({
  activeTab, onTabChange, isMobileMenuOpen, onMobileMenuClose,
  adminEmail, adminRole, onLogout,
}: EmailSidebarProps) {
  const navItems = [
    {
      id: 'email' as EmailSettingsTab,
      label: 'Email',
      subtitle: 'Objectif & configuration',
      icon: Mail,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
    },
    {
      id: 'pin' as EmailSettingsTab,
      label: 'Code PIN',
      subtitle: 'Protection du module Email',
      icon: KeyRound,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
    },
    {
      id: 'history' as EmailSettingsTab,
      label: 'History',
      subtitle: 'Journal d\'audit des emails',
      icon: Layers,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
    },
    {
      id: 'admin' as EmailSettingsTab,
      label: 'Admin',
      subtitle: 'Gestion des administrateurs',
      icon: ShieldCheck,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
    },
  ];

  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-30 w-72 lg:w-80 bg-white dark:bg-[#1E293B] border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-transform duration-300 shadow-lg md:shadow-none
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}
    >
      {/* Header / Brand */}
      <div className="p-6 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shadow-md">
              <Mail className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h1 className="font-extrabold text-base text-gray-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <span>Email Settings</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#FC9905]/20 text-[#FC9905] font-bold">PRO</span>
              </h1>
              <span className="text-[11px] text-gray-400 font-medium block">
                Oversea Email Administration
              </span>
            </div>
          </div>
          <button
            onClick={onMobileMenuClose}
            className="md:hidden p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <Link
          to="/email"
          className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
            <span>Retour aux Emails</span>
          </div>
          <span className="text-[10px] bg-white dark:bg-gray-700 px-2 py-0.5 rounded-md font-mono text-gray-500">ESC</span>
        </Link>
      </div>

      {/* Nav */}
      <div className="p-4 space-y-2 flex-1 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">
          Menu Paramètres
        </div>

        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`
                w-full text-left p-3.5 rounded-2xl flex items-center justify-between border transition-all duration-200 cursor-pointer
                ${isActive
                  ? `${item.bgActive} shadow-xs font-bold`
                  : 'bg-transparent border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 font-medium'}
              `}
            >
              <div className="flex items-center gap-3.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-2xs ${
                  isActive ? 'bg-white dark:bg-gray-800 shadow-sm' : 'bg-gray-100 dark:bg-gray-800'
                }`}>
                  <Icon className={`w-5 h-5 ${item.color}`} />
                </div>
                <div>
                  <span className="text-sm block">{item.label}</span>
                  <span className="text-[11px] text-gray-400 font-normal">{item.subtitle}</span>
                </div>
              </div>
              {isActive && <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-100 dark:border-gray-800">
        <div className="p-3 bg-gradient-to-br from-[#110195]/10 to-[#FC9905]/10 border border-blue-200/60 dark:border-blue-900/40 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
            </div>
            <div className="truncate">
              <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{adminEmail}</div>
              <span className="text-[10px] font-extrabold text-[#110195] dark:text-[#FC9905] uppercase tracking-wide">
                {adminRole}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            title="Verrouiller"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
