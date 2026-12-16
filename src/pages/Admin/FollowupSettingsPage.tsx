import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, X, Menu, Lock } from 'lucide-react';
import { FollowupSidebar, FollowupSettingsTab } from '../../components/admin/followup/settings/FollowupSidebar';
import FollowupTab from '../../components/admin/followup/settings/FollowupTab';
import FollowupPinTab from '../../components/admin/followup/settings/FollowupPinTab';
import FollowupHistoryTab from '../../components/admin/followup/settings/FollowupHistoryTab';
import FollowupStatsTab from '../../components/admin/followup/settings/FollowupStatsTab';
import FollowupAdminTab from '../../components/admin/followup/settings/FollowupAdminTab';
import FollowupUsersTab from '../../components/admin/followup/settings/FollowupUsersTab';
import { useFollowupLanguage } from '../../contexts/FollowupLanguageContext';
import { FOLLOWUP_SETTINGS_SESSION_KEY } from '../../components/admin/followup/settings/FollowupSettingsPinGuard';

function normalizeFollowupRole(role?: string | null): 'Super Admin' | 'Admin' | 'Member' | '' {
  const low = String(role || '').trim().toLowerCase();
  if (!low) return '';
  if (['super admin', 'supreme admin', 'superadmin', 'principal', 'supreme'].includes(low)) {
    return 'Super Admin';
  }
  if (low === 'admin' || low === 'super') return 'Admin';
  return 'Member';
}

export function FollowupSettingsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, t } = useFollowupLanguage();

  // Read strictly from followup_settings_session (no project_session or hardcoded Super Admin fallback)
  const session = (() => {
    try {
      const raw = sessionStorage.getItem(FOLLOWUP_SETTINGS_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  })();

  const adminName = String(session?.nameUser || '').trim();
  const normalizedRole = normalizeFollowupRole(session?.role);
  const isSuperAdmin = normalizedRole === 'Super Admin';
  const isAdmin = normalizedRole === 'Admin';
  const adminRole = normalizedRole || 'Admin';

  const [explicitPinTabRequested, setExplicitPinTabRequested] = useState<boolean>(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab') || window.location.hash.replace('#', '');
      return tabParam === 'pin';
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<FollowupSettingsTab>(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab') || window.location.hash.replace('#', '');
      if (tabParam && ['followup', 'pin', 'history', 'stats', 'users', 'admin'].includes(tabParam)) {
        return tabParam as FollowupSettingsTab;
      }

      const saved = localStorage.getItem('followup_settings_active_tab');
      if (saved && ['followup', 'pin', 'history', 'stats', 'users', 'admin'].includes(saved)) {
        if (saved === 'pin' && !isSuperAdmin) {
          return 'followup';
        }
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
        setExplicitPinTabRequested(tabParam === 'pin');
        setActiveTab(tabParam as FollowupSettingsTab);
      }
    } catch {}
  }, [location]);

  // Ensure non-Super Admin is never stuck on 'pin' tab from saved preference
  useEffect(() => {
    if (!isSuperAdmin && activeTab === 'pin' && !explicitPinTabRequested) {
      setActiveTab('followup');
    }
  }, [isSuperAdmin, activeTab, explicitPinTabRequested]);

  useEffect(() => {
    try {
      if (activeTab !== 'pin' || isSuperAdmin) {
        localStorage.setItem('followup_settings_active_tab', activeTab);
      }
    } catch {}
  }, [activeTab, isSuperAdmin]);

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

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [activeTab]);

  const handleTabChange = (tab: FollowupSettingsTab) => {
    if (tab === 'pin' && !isSuperAdmin) return;
    setExplicitPinTabRequested(false);
    setActiveTab(tab);
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(FOLLOWUP_SETTINGS_SESSION_KEY);
      sessionStorage.removeItem('followup_settings_authenticated');
    } catch {}
    window.dispatchEvent(new Event('followup_settings_lock'));
    navigate('/followup');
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
            onTabChange={handleTabChange}
            isMobileMenuOpen={isMobileMenuOpen}
            onMobileMenuClose={() => setIsMobileMenuOpen(false)}
            adminEmail={adminName || 'Admin'}
            adminRole={adminRole}
            isSuperAdmin={isSuperAdmin}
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
                {activeTab === 'followup' && <FollowupTab adminEmail={adminName} />}
                {activeTab === 'pin' && (
                  isSuperAdmin ? (
                    <FollowupPinTab />
                  ) : (
                    <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                        <Lock className="w-6 h-6" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        {t('Accès restreint aux Super Admins', 'Restricted to Super Admins')}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                        {t(
                          'Seul un Super Admin peut consulter ou modifier le code PIN partagé du module Follow-up.',
                          'Only a Super Admin can view or modify the shared Follow-up module PIN.'
                        )}
                      </p>
                    </div>
                  )
                )}
                {activeTab === 'history' && <FollowupHistoryTab />}
                {activeTab === 'stats' && <FollowupStatsTab />}
                {activeTab === 'users' && (isSuperAdmin || isAdmin) && (
                  <FollowupUsersTab adminEmail={adminName} />
                )}
                {activeTab === 'admin' && (isSuperAdmin || isAdmin) && (
                  <FollowupAdminTab adminEmail={adminName} />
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
