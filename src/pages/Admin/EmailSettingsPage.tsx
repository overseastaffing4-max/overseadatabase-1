// src/pages/Admin/EmailSettingsPage.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { Mail, X, Menu } from 'lucide-react';
import { EmailSidebar, EmailSettingsTab } from '../../components/admin/email/settings/EmailSidebar';
import EmailConfigTab from '../../components/admin/email/settings/EmailConfigTab';
import EmailPinTab from '../../components/admin/email/settings/EmailPinTab';
import EmailHistoryTab from '../../components/admin/email/settings/EmailHistoryTab';
import EmailAdminTab from '../../components/admin/email/settings/EmailAdminTab';

export default function EmailSettingsPage() {
  const [activeTab, setActiveTab] = useState<EmailSettingsTab>(() => {
    try {
      const saved = localStorage.getItem('email_settings_active_tab');
      if (saved && ['email', 'pin', 'history', 'admin'].includes(saved)) {
        return saved as EmailSettingsTab;
      }
    } catch {}
    return 'email';
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    try { localStorage.setItem('email_settings_active_tab', activeTab); } catch {}
    setIsMobileMenuOpen(false);
  }, [activeTab]);

  const session = JSON.parse(
    sessionStorage.getItem('email_settings_session') ||
    sessionStorage.getItem('super_admin_session') ||
    sessionStorage.getItem('project_session') ||
    '{}'
  );

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('email_settings_authenticated');
      sessionStorage.removeItem('email_settings_session');
      sessionStorage.removeItem('email_pin_verified');
    } catch {}
    window.dispatchEvent(new CustomEvent('email-settings-lock'));
    window.dispatchEvent(new CustomEvent('email_lock'));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col">
      <header className="md:hidden bg-white dark:bg-[#1E293B] border-b border-gray-200 dark:border-gray-800 px-4 py-3 sticky top-0 z-40 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 cursor-pointer"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center">
              <Mail className="w-4 h-4 text-[#FC9905]" />
            </div>
            <span className="font-bold text-base">Email Settings</span>
          </div>
        </div>
        <Link to="/email" className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 cursor-pointer">
          <X className="w-4 h-4" />
        </Link>
      </header>

      <div className="flex-1 flex flex-col md:flex-row w-full overflow-hidden">
        <EmailSidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isMobileMenuOpen={isMobileMenuOpen}
          onMobileMenuClose={() => setIsMobileMenuOpen(false)}
          adminEmail={session?.nameUser || session?.email || 'admin@overseastaffing.com'}
          adminRole={session?.role || 'Super Admin'}
          onLogout={handleLogout}
        />

        <main className="flex-1 h-full overflow-y-auto p-4 sm:p-6 lg:p-8 md:pl-80">
          <div className="max-w-6xl mx-auto pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
              >
                {activeTab === 'email' && <EmailConfigTab />}
                {activeTab === 'pin' && <EmailPinTab />}
                {activeTab === 'history' && <EmailHistoryTab />}
                {activeTab === 'admin' && <EmailAdminTab adminEmail={session?.nameUser || session?.email || ''} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
