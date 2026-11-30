// src/components/admin/settings/SettingsSidebar.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { User, History, Lock, ArrowLeft, ShieldCheck, ChevronRight, Settings, Shield, Link2, ClipboardCheck } from 'lucide-react';
import { RegisterSettingsTab } from '../../../types/registerSettings';
import { useLanguage } from '../../../LanguageContext';
import LanguageToggle from '../../common/LanguageToggle';

interface SettingsSidebarProps {
  activeTab: RegisterSettingsTab;
  onSelectTab: (tab: RegisterSettingsTab) => void;
  adminEmail?: string;
  isPrincipalAdmin?: boolean;
  onCloseMobile?: () => void;
}

export function SettingsSidebar({
  activeTab,
  onSelectTab,
  adminEmail,
  isPrincipalAdmin = true,
  onCloseMobile,
}: SettingsSidebarProps) {
  const { language } = useLanguage();

  const allTabs = [
    {
      id: 'employee' as RegisterSettingsTab,
      label: language === 'FR' ? 'Employés' : 'Employees',
      subtitle: language === 'FR' ? 'Annuaire & gestion des employés' : 'Directory & employee management',
      icon: User,
      color: 'text-[#110195] dark:text-blue-400',
    },
    {
      id: 'links' as RegisterSettingsTab,
      label: language === 'FR' ? 'Liens' : 'Form Links',
      subtitle: language === 'FR' ? 'Liens formulaires agents' : 'Agent form links generator',
      icon: Link2,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'history' as RegisterSettingsTab,
      label: language === 'FR' ? 'Historique' : 'Audit Logs',
      subtitle: language === 'FR' ? 'Journal des modifications & logs' : 'Action history & modification audit',
      icon: History,
      color: 'text-[#FC9905]',
    },
    {
      id: 'pin' as RegisterSettingsTab,
      label: 'PIN Code',
      subtitle: language === 'FR' ? 'Codes de sécurité (Register & Form)' : 'Security PINs (Register & Forms)',
      icon: Lock,
      color: 'text-[#110195] dark:text-[#FC9905]',
      principalOnly: true,
    },
    {
      id: 'admin' as RegisterSettingsTab,
      label: language === 'FR' ? 'Administrateurs' : 'Admin Accounts',
      subtitle: language === 'FR' ? 'Comptes administrateurs Supabase' : 'Supabase admin accounts & roles',
      icon: Shield,
      color: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      id: 'assessment' as RegisterSettingsTab,
      label: 'Assessments',
      subtitle: language === 'FR' ? 'Tests candidats (Grammar, Reading, Typing)' : 'Candidate tests (Grammar, Reading, Typing)',
      icon: ClipboardCheck,
      color: 'text-[#FC9905]',
    },
  ];

  const tabs = allTabs.filter(tab => !tab.principalOnly || isPrincipalAdmin);

  return (
    <aside className="h-full w-full md:w-72 lg:w-80 bg-white dark:bg-[#1E293B] border-r border-gray-200/80 dark:border-gray-800 flex flex-col justify-between shrink-0 transition-all select-none">
      {/* Brand & Top Header */}
      <div className="p-6 border-b border-gray-100 dark:border-gray-800 shrink-0">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shadow-md">
            <Settings className="w-5 h-5 text-[#FC9905]" />
          </div>
          <div>
            <h1 className="font-serif font-extrabold text-lg text-[#110195] dark:text-white tracking-tight flex items-center gap-1.5">
              <span>Settings</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#FC9905]/20 text-[#FC9905] font-bold">REG</span>
            </h1>
            <span className="text-[11px] text-gray-400 font-medium block">
              Oversea Staffing Solutions
            </span>
          </div>
        </div>

        {/* Language Toggle & Back Link */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-800/60 p-2 rounded-xl border border-gray-200/80 dark:border-gray-700/60">
            <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
              {language === 'FR' ? 'Langue / Language' : 'Language / Langue'}
            </span>
            <LanguageToggle variant="compact" />
          </div>

          <Link
            to="/admin/register"
            onClick={onCloseMobile}
            className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group"
          >
            <div className="flex items-center gap-2">
              <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
              <span>{language === 'FR' ? 'Retour à Register' : 'Back to Register'}</span>
            </div>
            <span className="text-[10px] bg-white dark:bg-gray-700 px-2 py-0.5 rounded-md font-mono text-gray-500">ESC</span>
          </Link>
        </div>
      </div>

      {/* Navigation Items */}
      <div className="p-4 space-y-2 flex-1 min-h-0 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">
          {language === 'FR' ? 'Onglets de Configuration' : 'Configuration Tabs'}
        </div>

        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => {
                onSelectTab(tab.id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`
                w-full text-left p-3.5 rounded-2xl flex items-center justify-between border transition-all duration-200 cursor-pointer
                ${
                  isActive
                    ? 'bg-[#FC9905]/10 dark:bg-amber-950/40 text-[#FC9905] border-[#FC9905]/30 shadow-xs font-bold'
                    : 'bg-transparent border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 font-medium'
                }
              `}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-2xs ${
                    isActive ? 'bg-white dark:bg-gray-800 shadow-sm' : 'bg-gray-100 dark:bg-gray-800'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${tab.color}`} />
                </div>
                <div>
                  <span className="text-sm block">{tab.label}</span>
                  <span className="text-[11px] text-gray-400 font-normal">{tab.subtitle}</span>
                </div>
              </div>

              {isActive && <ChevronRight className="w-4 h-4 text-[#FC9905] shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Footer Admin Status */}
      <div className="p-4 border-t border-gray-100 dark:border-gray-800 shrink-0">
        <div className="p-3 bg-gradient-to-br from-[#110195]/10 to-[#FC9905]/10 border border-blue-200/60 dark:border-blue-900/40 rounded-2xl flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
          </div>
          <div className="truncate min-w-0">
            <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
              {adminEmail || 'admin@overseastaffing.com'}
            </div>
            <span className="text-[10px] font-extrabold text-[#110195] dark:text-[#FC9905] uppercase tracking-wide">
              Administrateur Authentifié
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default SettingsSidebar;
