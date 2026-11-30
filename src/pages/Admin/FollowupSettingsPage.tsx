import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, X, Menu } from 'lucide-react';
import { FollowupSidebar, FollowupSettingsTab } from '../../components/admin/followup/settings/FollowupSidebar';
import FollowupTab from '../../components/admin/followup/settings/FollowupTab';
import FollowupPinTab from '../../components/admin/followup/settings/FollowupPinTab';
import FollowupHistoryTab from '../../components/admin/followup/settings/FollowupHistoryTab';
import FollowupStatsTab from '../../components/admin/followup/settings/FollowupStatsTab';
import FollowupAdminTab from '../../components/admin/followup/settings/FollowupAdminTab';
import FollowupUsersTab from '../../components/admin/followup/settings/FollowupUsersTab';
import { useFollowupLanguage } from '../../contexts/FollowupLanguageContext';

export function FollowupSettingsPage() {
  const location = useLocation();
  const { language, t } = useFollowupLanguage();

  const [activeTab, setActiveTab] = useState<FollowupSettingsTab>(() => {
    try {
      // Priority 1: Check URL search or hash (e.g. ?tab=users or #users)
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab') || window.location.hash.replace('#', '');
      if (tabParam && ['followup', 'pin', 'history', 'stats', 'users', 'admin'].includes(tabParam)) {
        return tabParam as FollowupSettingsTab;
      }

      // Priority 2: Saved in localStorage
      const saved = localStorage.getItem('followup_settings_active_tab');
      if (saved && ['followup', 'pin', 'history', 'stats', 'users', 'admin'].includes(saved)) {
        return saved as FollowupSettingsTab;
      }
    } catch {}
    return 'followup';
  });

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  // Sync tab with URL if location changes
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(location.search);
      const tabParam = searchParams.get('tab') || location.hash.replace('#', '');
      if (tabParam && ['followup', 'pin', 'history', 'stats', 'users', 'admin'].includes(tabParam)) {
        setActiveTab(tabParam as FollowupSettingsTab);
      }
    } catch {}
  }, [location]);

  useEffect(() => {
    try {
      localStorage.setItem('followup_settings_active_tab', activeTab);
    } catch {}
  }, [activeTab]);

  useEffect(() => {
    const saved = sessionStorage.getItem('followup_settings_scroll');
    if (saved && mainRef.current) {
      mainRef.current.scrollTop = parseInt(saved, 10);
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (mainRef.current) {
        try {
          sessionStorage.setItem('followup_settings_scroll', String(mainRef.current.scrollTop));
        } catch {}
      }
    };
    const el = mainRef.current;
    el?.addEventListener('scroll', handleScroll, { passive: true });
    return () => el?.removeEventListener('scroll', handleScroll);
  }, []);

  // Session admin
  const session = JSON.parse(
    sessionStorage.getItem('followup_settings_session') ||
    sessionStorage.getItem('super_admin_session') ||
    sessionStorage.getItem('project_session') ||
    '{}'
  );

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [activeTab]);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('followup_settings_authenticated');
      sessionStorage.removeItem('followup_settings_session');
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('followup-settings-lock'));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col">
      {/* Header Mobile */}
      <header className="md:hidden bg-white dark:bg-[#1E293B] border-b border-gray-200 dark:border-gray-800 px-4 py-3 sticky top-0 z-40 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 cursor-pointer"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
            </div>
            <span className="font-bold text-base text-gray-900 dark:text-white">
              {t('Paramètres Followup', 'Followup Settings')}
            </span>
          </div>
        </div>

        <Link
          to="/followup"
          className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 text-xs font-bold cursor-pointer"
        >
          <X className="w-4 h-4" />
        </Link>
      </header>

      {/* Layout: Sidebar + Content */}
      <div className="flex-1 flex flex-col md:flex-row w-full md:h-[calc(100vh-0px)] md:overflow-hidden">
        {/* Sidebar : sticky sur desktop */}
        <div className="md:sticky md:top-0 md:h-screen md:overflow-y-auto">
          <FollowupSidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            isMobileMenuOpen={isMobileMenuOpen}
            onMobileMenuClose={() => setIsMobileMenuOpen(false)}
            adminEmail={session?.nameUser || session?.email || 'admin@overseastaffing.com'}
            adminRole={session?.role || 'Super Admin'}
            onLogout={handleLogout}
          />
        </div>

        {/* Contenu : scroll indépendant */}
        <main ref={mainRef} className="flex-1 md:overflow-y-auto md:h-screen p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeTab}-${language}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
              >
                {activeTab === 'followup' && <FollowupTab adminEmail={session?.nameUser || ''} />}
                {activeTab === 'pin' && <FollowupPinTab />}
                {activeTab === 'history' && <FollowupHistoryTab />}
                {activeTab === 'stats' && <FollowupStatsTab />}
                {activeTab === 'users' && (
                  <FollowupUsersTab
                    adminEmail={session?.nameUser || session?.email || ''}
                  />
                )}
                {activeTab === 'admin' && (
                  <FollowupAdminTab
                    adminEmail={session?.nameUser || session?.email || ''}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}

export default FollowupSettingsPage;
