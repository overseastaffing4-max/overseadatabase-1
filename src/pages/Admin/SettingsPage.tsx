// src/pages/Admin/SettingsPage.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Settings, ArrowLeft, Menu, X, Lock } from 'lucide-react';
import { RegisterSettingsTab } from '../../types/registerSettings';
import SettingsSidebar from '../../components/admin/settings/SettingsSidebar';
import EmployeeTab from '../../components/admin/settings/EmployeeTab';
import LinksTab from '../../components/admin/settings/LinksTab';
import HistoryTab from '../../components/admin/settings/HistoryTab';
import PinTab from '../../components/admin/settings/PinTab';
import SettingsAdminsTab from '../../components/settings/SettingsAdminsTab';
import { REGISTER_SETTINGS_SESSION_KEY } from '../../components/admin/settings/RegisterSettingsPinGuard';
import { useLanguage } from '../../LanguageContext';

export default function SettingsPage() {
  const { language } = useLanguage();
  const isFR = language === 'FR';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as RegisterSettingsTab;

  const [activeTab, setActiveTab] = useState<RegisterSettingsTab>(() => {
    if (tabParam === 'history' || tabParam === 'pin' || tabParam === 'admin' || tabParam === 'links' || tabParam === 'employee') {
      return tabParam;
    }
    try {
      const saved = localStorage.getItem('register_settings_active_tab');
      if (saved && ['employee', 'links', 'history', 'pin', 'admin'].includes(saved)) {
        return saved as RegisterSettingsTab;
      }
    } catch {}
    return 'employee';
  });

  useEffect(() => {
    try {
      localStorage.setItem('register_settings_active_tab', activeTab);
    } catch {}
  }, [activeTab]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Retrieve user identity and role from register_settings_session
  const sessionUser = (() => {
    try {
      const stored = sessionStorage.getItem(REGISTER_SETTINGS_SESSION_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
    return null;
  })();

  const adminName = sessionUser?.nameUser || 'Admin';
  const adminRole = sessionUser?.role || 'Admin';
  const isPrincipalAdmin = ['super admin', 'superadmin', 'principal', 'supreme admin'].includes(
    String(adminRole).trim().toLowerCase()
  );

  // If a non-Super-Admin lands with 'pin' saved in localStorage (without ?tab=pin), fallback to 'employee'
  useEffect(() => {
    if (!isPrincipalAdmin && activeTab === 'pin' && tabParam !== 'pin') {
      setActiveTab('employee');
    }
  }, [isPrincipalAdmin, activeTab, tabParam]);

  // Sync tab with URL search param
  const handleSelectTab = (tab: RegisterSettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (tabParam === 'employee' || tabParam === 'links' || tabParam === 'history' || tabParam === 'pin' || tabParam === 'admin') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(REGISTER_SETTINGS_SESSION_KEY);
      sessionStorage.removeItem('admin_register_pin_verified');
      sessionStorage.removeItem('register_pin_verified');
      localStorage.removeItem('oversea_admin_session');
    } catch {}
    window.dispatchEvent(new CustomEvent('register_settings_lock'));
    navigate('/admin/register');
  };

  return (
    <div className="h-screen h-[100dvh] bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col overflow-hidden">
      {/* Mobile Top Header */}
      <header className="md:hidden shrink-0 bg-white dark:bg-[#1E293B] border-b border-gray-200 dark:border-gray-800 px-4 py-3 z-40 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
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
            <span className="font-bold text-base font-serif text-[#110195] dark:text-white">
              ⚙️ Settings
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/register"
            className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FC9905]" />
            <span>Register</span>
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col md:flex-row w-full max-w-[1600px] mx-auto min-h-0 h-full overflow-hidden">
        {/* Left Sidebar (Desktop & Mobile Drawer) - Fixed in place */}
        <div
          className={`
            fixed md:static inset-y-0 left-0 z-30 transform transition-transform duration-300 md:transform-none flex h-full shrink-0
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          `}
        >
          <SettingsSidebar
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            adminEmail={adminName}
            adminRole={adminRole}
            isPrincipalAdmin={isPrincipalAdmin}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />
        </div>

        {/* Mobile Backdrop */}
        {isMobileMenuOpen && (
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-20 bg-black/50 backdrop-blur-xs"
          />
        )}

        {/* Right Main Content Area - Scrolls independently */}
        <main className="flex-1 h-full min-h-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto pb-16">
            {/* Top Bar / Title */}
            <div className="mb-6 hidden md:flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-serif font-extrabold text-[#110195] dark:text-white flex items-center gap-2.5">
                  <span>⚙️ Settings</span>
                  <span className="text-xs font-sans font-semibold px-2.5 py-1 bg-[#FC9905]/15 text-[#FC9905] rounded-lg">
                    {activeTab === 'employee' ? (isFR ? '👤 Employés' : '👤 Employees') :
                     activeTab === 'links' ? (isFR ? '🔗 Liens' : '🔗 Form Links') :
                     activeTab === 'history' ? (isFR ? '📜 Historique' : '📜 Audit Logs') :
                     activeTab === 'pin' ? (isFR ? '🔐 Code PIN' : '🔐 PIN Code') :
                     (isFR ? '🛡️ Administrateurs' : '🛡️ Admin Accounts')}
                  </span>
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {language === 'FR' ? 'Panneau de configuration dédié Oversea Staffing Solutions' : 'Dedicated Settings & Configuration Panel Oversea Staffing Solutions'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleLogout}
                  className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-rose-50 dark:bg-gray-800 dark:hover:bg-rose-950/40 text-gray-600 hover:text-rose-600 dark:text-gray-300 dark:hover:text-rose-300 text-xs font-bold border border-gray-200 dark:border-gray-700 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{language === 'FR' ? 'Déconnexion' : 'Log out'}</span>
                </button>
              </div>
            </div>

            {/* Tab Content with Animated Transition */}
            <div className="bg-white/80 dark:bg-[#1E293B]/80 backdrop-blur-xl border border-gray-200/80 dark:border-gray-800 rounded-3xl p-6 shadow-sm">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.18 }}
                >
                  {activeTab === 'employee' && <EmployeeTab adminEmail={adminName} />}
                  {activeTab === 'links' && <LinksTab adminEmail={adminName} />}
                  {activeTab === 'history' && <HistoryTab />}
                  {activeTab === 'pin' && (
                    isPrincipalAdmin ? (
                      <PinTab adminEmail={adminName} />
                    ) : (
                      <div className="p-8 text-center text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900">
                        {isFR ? "Accès restreint. Seul un Super Admin peut accéder aux codes PIN." : "Restricted access. Only a Super Admin can access PIN codes."}
                      </div>
                    )
                  )}
                  {activeTab === 'admin' && <SettingsAdminsTab session={sessionUser} auditTarget="register" />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </main>
      </div>

    </div>
  );
}
