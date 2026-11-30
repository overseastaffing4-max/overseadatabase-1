import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Settings, 
  History, 
  Users, 
  Crown, 
  ArrowLeft, 
  ShieldCheck, 
  Menu, 
  X,
  Database,
  Lock,
  Globe,
  Sliders,
  ChevronRight,
  LogOut,
  User,
  KeyRound
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { projectHistoryService } from './services/projectHistoryService';
import SettingsHistoryTab from './components/settings/SettingsHistoryTab';
import SettingsAccountTab from './components/settings/SettingsAccountTab';
import SettingsAdminsTab from './components/settings/SettingsAdminsTab';
import SettingsSuperAdminTab from './components/settings/SettingsSuperAdminTab';
import SettingsPinTab from './components/admin/SettingsTab';
import { SettingsTab } from './types/settings';
import { SessionPinLockModal } from './components/common/SessionPinLockModal';
import { useSessionLock } from './hooks/useSessionLock';
import { INACTIVITY_STORAGE_KEYS } from './hooks/useInactivityTimer';
import { getSuperAdminSession, logoutSuperAdmin } from './ProtectedRoute';
import AutoLockCountdownModal from './components/common/AutoLockCountdownModal';

export default function SettingsPage() {
  const { language, setLanguage } = useLanguage();
  const isFr = language === 'FR';

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as SettingsTab;

  const session = getSuperAdminSession();

  // Auto-lock settings page after inactivity (locks with PIN overlay)
  const { isLocked, isWarning, secondsRemaining, unlock, resetTimer, lockNow } = useSessionLock({
    enabled: !!session,
    storageKey: INACTIVITY_STORAGE_KEYS.PROJECTS,
    defaultMinutes: 5,
  });

  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    if (tabParam && (tabParam === 'admins' || tabParam === 'superadmin' || tabParam === 'history' || tabParam === 'account' || tabParam === 'attendance_pin')) {
      return tabParam;
    }
    try {
      const saved = localStorage.getItem('project_settings_active_tab');
      if (saved && (saved === 'admins' || saved === 'superadmin' || saved === 'history' || saved === 'account' || saved === 'attendance_pin')) {
        return saved as SettingsTab;
      }
    } catch {}
    return 'history';
  });

  useEffect(() => {
    try {
      localStorage.setItem('project_settings_active_tab', activeTab);
    } catch {}
  }, [activeTab]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [lastConnected, setLastConnected] = useState<string | null>(null);

  useEffect(() => {
    const fetchLastConnection = async () => {
      try {
        const lastLogin = await projectHistoryService.getLastLogin();
        if (lastLogin) {
          const name = lastLogin.nom || lastLogin.nameUser || lastLogin.performed_by;
          if (name) {
            setLastConnected(name);
          }
        }
      } catch (err) {
        console.error('Error fetching last connection:', err);
      }
    };
    fetchLastConnection();
  }, []);

  // Sync tab with URL search parameter
  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (tabParam && (tabParam === 'history' || tabParam === 'admins' || tabParam === 'superadmin' || tabParam === 'account')) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const allNavItems = [
    {
      id: 'history' as SettingsTab,
      label: isFr ? 'Historique' : 'History',
      subtitle: isFr ? 'Audit logs & diffs' : 'Audit logs & diffs',
      icon: History,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/10 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
    },
    {
      id: 'account' as SettingsTab,
      label: isFr ? 'Mon Compte' : 'Account Management',
      subtitle: isFr ? 'Changer votre PIN' : 'Change your PIN',
      icon: User,
      color: 'text-emerald-500',
      bgActive: 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
    },
    {
      id: 'admins' as SettingsTab,
      label: isFr ? 'Gestion des Admins' : 'Admin Management',
      subtitle: isFr ? 'Comptes, PINs & Rôles' : 'Accounts, PINs & Roles',
      icon: Users,
      color: 'text-[#110195] dark:text-blue-400',
      bgActive: 'bg-blue-500/10 text-blue-900 dark:text-blue-300 border-blue-300 dark:border-blue-700/60'
    },
    {
      id: 'superadmin' as SettingsTab,
      label: isFr ? 'Accès aux Rôles' : 'Role Access',
      subtitle: isFr ? 'Changer les rôles' : 'Change roles',
      icon: Crown,
      color: 'text-amber-500',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60'
    },
    {
      id: 'attendance_pin' as SettingsTab,
      label: isFr ? 'PIN Feuille Présence' : 'Attendance Sheet PIN',
      subtitle: isFr ? 'Sécurité /attendance' : 'Security /attendance',
      icon: KeyRound,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60'
    }
  ];

  const isSuperAdmin = session?.role === 'Super Admin' || session?.role === 'Supreme Admin';
  const navItems = allNavItems.filter(item => {
    // Only the standalone role-switcher tab is reserved for Super Admin; 'admins' tab is accessible to all settings viewers
    if (!isSuperAdmin && item.id === 'superadmin') return false;
    return true;
  });

  return (
    <div className="h-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col pt-0">
      
      {/* Mobile Top Navbar */}
      <header className="md:hidden shrink-0 bg-white dark:bg-[#1E293B] border-b border-gray-200 dark:border-gray-800 px-4 py-3 sticky top-0 z-40 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 cursor-pointer"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center">
              <Settings className="w-4 h-4 text-[#FC9905]" />
            </div>
            <span className="font-bold text-base">
              {isFr ? "Paramètres" : "Settings"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={logoutSuperAdmin}
            className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title={isFr ? "Verrouiller la session" : "Lock Session"}
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
          <Link
            to="/"
            className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isFr ? "Projets" : "Projects"}</span>
          </Link>
        </div>
      </header>

      {/* Main Layout Container */}
      <div className="flex-1 flex flex-col md:flex-row w-full max-w-[1600px] mx-auto min-h-0 h-full overflow-hidden">
        
        {/* Left Sidebar */}
        <aside
          className={`
            fixed md:static z-30 h-full w-72 lg:w-80 bg-white dark:bg-[#1E293B] border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-transform duration-300 shrink-0
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          `}
        >
          {/* Sidebar Top / Brand */}
          <div className="p-6 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between mb-4">
              <Link to="/" className="flex items-center gap-2.5 group">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-blue-700 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Settings className="w-5 h-5 text-[#FC9905]" />
                </div>
                <div>
                  <h1 className="font-extrabold text-base text-gray-900 dark:text-white tracking-tight">
                    {isFr ? "Paramètres" : "Settings"}
                  </h1>
                  <span className="text-[11px] text-gray-400 font-medium block">
                    Oversea Staffing Solutions
                  </span>
                </div>
              </Link>

              {/* Close button for mobile */}
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="md:hidden p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Back to Projects Button */}
            <Link
              to="/"
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
                <span>{isFr ? "Retour aux Projets" : "Back to Projects"}</span>
              </div>
              <span className="text-[10px] bg-white dark:bg-gray-700 px-2 py-0.5 rounded-md font-mono text-gray-500">ESC</span>
            </Link>
          </div>

          {/* Navigation Links (Tabs) */}
          <div className="p-4 space-y-2 flex-1 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">
              {isFr ? "Navigation Administration" : "Admin Navigation"}
            </div>

            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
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
                      <span className="text-sm block">
                        {item.label}
                      </span>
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

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
            {/* Super Admin Session Badge */}
            <div className="p-3 bg-gradient-to-br from-amber-500/10 to-orange-500/5 dark:from-amber-950/40 dark:to-orange-950/20 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  <Crown className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
                    {session?.nameUser || 'MIKE THOMPSON'}
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
                    {session?.role || 'Super Admin'}
                  </span>
                </div>
              </div>
              <button
                onClick={logoutSuperAdmin}
                className="p-1.5 text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                title={isFr ? "Verrouiller la session" : "Lock Session"}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {/* Last Connected User */}
            {lastConnected && (
              <div className="p-2.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl flex items-center justify-between text-xs">
                <div className="flex flex-col text-gray-600 dark:text-gray-400">
                  <span className="text-[10px] uppercase font-bold text-gray-400">{isFr ? "Dernière connexion par" : "Last connected by"}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-200">{lastConnected}</span>
                </div>
              </div>
            )}
            
            {/* Language Switcher */}
            <div className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
                <Globe className="w-3.5 h-3.5 text-[#FC9905]" />
                <span>{isFr ? "Langue" : "Language"}</span>
              </div>
              <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 p-0.5 bg-white dark:bg-gray-800">
                <button
                  type="button"
                  onClick={() => setLanguage('FR')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${language === 'FR' ? 'bg-[#110195] text-white' : 'text-gray-600 dark:text-gray-400'}`}
                >
                  FR
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('EN')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded cursor-pointer ${language === 'EN' ? 'bg-[#110195] text-white' : 'text-gray-600 dark:text-gray-400'}`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Backdrop */}
        {isMobileMenuOpen && (
          <div 
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-20 bg-black/50 backdrop-blur-xs"
          />
        )}

        {/* Right Main Content Area */}
        <main className="flex-1 h-full min-h-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto pb-16">
            {/* Top Breadcrumb Bar */}
          <div className="mb-6 hidden md:flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
              <Link to="/" className="hover:text-gray-900 dark:hover:text-white transition-colors">
                {isFr ? "Tableau de Bord" : "Dashboard"}
              </Link>
              <span>/</span>
              <span className="text-gray-900 dark:text-white">
                {isFr ? "Paramètres" : "Settings"}
              </span>
              <span>/</span>
              <span className="text-[#FC9905] font-bold">
                {activeTab === 'history' && (isFr ? 'Historique' : 'History')}
                {activeTab === 'account' && (isFr ? 'Mon Compte' : 'Account')}
                {activeTab === 'admins' && (isFr ? 'Gestion des Admins' : 'Admin Management')}
                {activeTab === 'superadmin' && (isFr ? 'Accès aux Rôles' : 'Role Access')}
                {activeTab === 'attendance_pin' && (isFr ? 'PIN Feuille Présence' : 'Attendance Sheet PIN')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={logoutSuperAdmin}
                className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-rose-50 dark:bg-gray-800 dark:hover:bg-rose-950/40 text-gray-600 hover:text-rose-600 dark:text-gray-300 dark:hover:text-rose-300 text-xs font-bold border border-gray-200 dark:border-gray-700 flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                title={isFr ? "Verrouiller la session" : "Lock session"}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isFr ? "Verrouiller" : "Lock Session"}</span>
              </button>
            </div>
          </div>

          {/* Dynamic Tab Content Switcher with Animation */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
            >
              {activeTab === 'history' && <SettingsHistoryTab />}
              {activeTab === 'account' && <SettingsAccountTab session={session} />}
              {activeTab === 'admins' && <SettingsAdminsTab session={session} />}
              {activeTab === 'superadmin' && <SettingsSuperAdminTab />}
              {activeTab === 'attendance_pin' && <SettingsPinTab currentAdminEmail={session?.nameUser || 'SuperAdmin'} />}
            </motion.div>
          </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Session Pin Lock Modal on inactivity timeout */}
      {isLocked && (
        <SessionPinLockModal
          pinType="project"
          title="Paramètres verrouillés"
          onSuccess={unlock}
        />
      )}

      {/* 30-Second Auto-Lock Countdown Warning Modal */}
      <AutoLockCountdownModal
        isOpen={isWarning && !isLocked}
        secondsRemaining={secondsRemaining}
        onStayLoggedIn={resetTimer}
        onLockNow={lockNow}
        totalCountdown={30}
      />
    </div>
  );
}
