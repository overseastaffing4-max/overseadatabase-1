// src/components/admin/followup/settings/FollowupSidebar.tsx
import React from 'react';
import {
  ClipboardList, Lock, Layers, ShieldCheck, ArrowLeft, LogOut, ChevronRight, X, BarChart3, Users, Globe,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';

export type FollowupSettingsTab = 'followup' | 'pin' | 'history' | 'stats' | 'users' | 'admin';

interface FollowupSidebarProps {
  activeTab: FollowupSettingsTab;
  onTabChange: (tab: FollowupSettingsTab) => void;
  isMobileMenuOpen: boolean;
  onMobileMenuClose: () => void;
  adminEmail: string;
  adminRole: string;
  onLogout: () => void;
}

export function FollowupSidebar({
  activeTab, onTabChange, isMobileMenuOpen, onMobileMenuClose,
  adminEmail, adminRole, onLogout,
}: FollowupSidebarProps) {
  const { language, setLanguage, t } = useFollowupLanguage();

  const PRINCIPAL_EMAILS = [
    'mikethompson@overseastaffingsolutions.com',
    'rodney@overseastaffingsolutions.com',
  ];
  const PRINCIPAL_ROLES = [
    'principal',
    'superadmin',
    'super admin',
    'supreme admin',
    'supreme',
  ];

  const cleanEmail = (adminEmail || '').trim().toLowerCase();
  const cleanRole = (adminRole || '').trim().toLowerCase();
  const isPrincipal = PRINCIPAL_EMAILS.includes(cleanEmail) || PRINCIPAL_ROLES.includes(cleanRole);

  const navItems = [
    {
      id: 'followup' as FollowupSettingsTab,
      label: t('Suivi', 'Followup'),
      subtitle: t('Tableau de suivi & activités', 'Follow-ups & activities table'),
      icon: ClipboardList,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
    },
    {
      id: 'pin' as FollowupSettingsTab,
      label: t('PIN', 'PIN'),
      subtitle: t('Code PIN & Verrouillage auto', 'PIN code & Auto-lock'),
      icon: Lock,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
    },
    {
      id: 'history' as FollowupSettingsTab,
      label: t('Historique', 'History'),
      subtitle: t("Journal d'audit des suivis", 'Follow-ups audit log'),
      icon: Layers,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
    },
    {
      id: 'stats' as FollowupSettingsTab,
      label: t('Statistiques', 'Statistics'),
      subtitle: t('Graphiques & analyses', 'Charts & analytics'),
      icon: BarChart3,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
    },
    // Show 'users' tab if principal admin
    ...(isPrincipal ? [{
      id: 'users' as FollowupSettingsTab,
      label: t('Utilisateurs', 'Users'),
      subtitle: t('Applicants & Usernames', 'Applicants & Usernames'),
      icon: Users,
      color: 'text-purple-600 dark:text-purple-400',
      bgActive: 'bg-purple-500/15 text-purple-900 dark:text-purple-200 border-purple-400 dark:border-purple-600/60',
    }] : []),
    {
      id: 'admin' as FollowupSettingsTab,
      label: t('Admin', 'Admin'),
      subtitle: t('Gestion des administrateurs', 'Administrators management'),
      icon: ShieldCheck,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
    },
  ];

  return (
    <aside
      className={`
        fixed md:sticky md:top-0 md:h-screen inset-y-0 left-0 z-30 
        w-72 lg:w-80 
        bg-white dark:bg-[#1E293B] border-r border-gray-200 dark:border-gray-800 
        flex flex-col justify-between 
        transition-transform duration-300 md:translate-x-0 md:overflow-y-auto
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}
    >
      {/* Sidebar Header / Brand */}
      <div className="p-6 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h1 className="font-extrabold text-base text-gray-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <span>{t('Paramètres Suivi', 'Followup Settings')}</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#FC9905]/20 text-[#FC9905] font-bold">PRO</span>
              </h1>
              <span className="text-[11px] text-gray-400 font-medium block">
                {t('Administration des suivis Oversea', 'Oversea Follow-up Administration')}
              </span>
            </div>
          </div>

          {/* Mobile close */}
          <button
            onClick={onMobileMenuClose}
            className="md:hidden p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Back button */}
        <Link
          to="/followup"
          className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
            <span>{t('Retour aux Suivis', 'Back to Follow-ups')}</span>
          </div>
          <span className="text-[10px] bg-white dark:bg-gray-700 px-2 py-0.5 rounded-md font-mono text-gray-500">ESC</span>
        </Link>
      </div>

      {/* Navigation */}
      <div className="p-4 space-y-2 flex-1 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">
          {t('Menu Paramètres', 'Settings Menu')}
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
                  <span className="text-[11px] text-gray-400 font-normal">
                    {item.subtitle}
                  </span>
                </div>
              </div>
              {isActive && (
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Language Toggle */}
      <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-2 rounded-xl bg-gray-50 dark:bg-gray-800/60">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300">
            <Globe className="w-4 h-4 text-[#FC9905]" />
            <span>{t('Langue', 'Language')}</span>
          </div>
          <div className="flex items-center p-0.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setLanguage('FR')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                language === 'FR' ? 'bg-[#110195] text-white shadow-sm' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setLanguage('EN')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                language === 'EN' ? 'bg-[#110195] text-white shadow-sm' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Footer: Admin Session */}
      <div className="p-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
        <div className="p-3 bg-gradient-to-br from-[#110195]/10 to-[#FC9905]/10 border border-blue-200/60 dark:border-blue-900/40 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
            </div>
            <div className="truncate">
              <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
                {adminEmail}
              </div>
              <span className="text-[10px] font-extrabold text-[#110195] dark:text-[#FC9905] uppercase tracking-wide">
                {adminRole}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            title="Lock / Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default FollowupSidebar;
