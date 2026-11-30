// src/pages/Admin/SettingsPage.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useSearchParams } from 'react-router-dom';
import { Settings, ArrowLeft, Menu, X, ShieldCheck, Mail, Lock, KeyRound, Loader2, AlertCircle } from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { RegisterSettingsTab } from '../../types/registerSettings';
import SettingsSidebar from '../../components/admin/settings/SettingsSidebar';
import EmployeeTab from '../../components/admin/settings/EmployeeTab';
import LinksTab from '../../components/admin/settings/LinksTab';
import HistoryTab from '../../components/admin/settings/HistoryTab';
import PinTab from '../../components/admin/settings/PinTab';
import AdminTab from '../../components/admin/settings/AdminTab';
import AssessmentTab from '../../components/admin/settings/AssessmentTab';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { useLanguage } from '../../LanguageContext';
import LanguageToggle from '../../components/common/LanguageToggle';
import { adminService, Admin } from '../../services/adminService';

export default function SettingsPage() {
  const { language } = useLanguage();
  const isFR = language === 'FR';
  const { admin, isAuthenticated, loading, error, login, logout, setError } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as RegisterSettingsTab;

  const [adminsList, setAdminsList] = useState<Admin[]>([]);
  const [activeTab, setActiveTab] = useState<RegisterSettingsTab>(() => {
    if (tabParam === 'history' || tabParam === 'pin' || tabParam === 'admin' || tabParam === 'links' || tabParam === 'employee' || tabParam === 'assessment') {
      return tabParam;
    }
    try {
      const saved = localStorage.getItem('register_settings_active_tab');
      if (saved && ['employee', 'links', 'history', 'pin', 'admin', 'assessment'].includes(saved)) {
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

  useEffect(() => {
    adminService.getAllAdmins().then(setAdminsList).catch(() => {});
  }, []);

  const session = adminService.getSession();
  const currentEmail = (admin?.email || session?.email || '').trim().toLowerCase();
  const currentAdminObj = adminsList.find(a => a.email.toLowerCase().trim() === currentEmail);
  const currentRole = currentAdminObj?.role || session?.role || admin?.role || 'secondary';
  const isPrincipalAdmin = currentRole === 'principal' || currentRole === 'superadmin' || currentRole === 'Super Admin' || currentEmail === 'mikethompson@overseastaffingsolutions.com';

  useEffect(() => {
    if (!isPrincipalAdmin && activeTab === 'pin') {
      setActiveTab('employee');
      setSearchParams({ tab: 'employee' });
    }
  }, [isPrincipalAdmin, activeTab]);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sync tab with URL search param
  const handleSelectTab = (tab: RegisterSettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (tabParam === 'employee' || tabParam === 'links' || tabParam === 'history' || tabParam === 'pin' || tabParam === 'admin' || tabParam === 'assessment') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError(MESSAGES.ERROR.LOGIN_REQUIRED_FIELDS);
      return;
    }
    const success = await login(email, password);
    if (success) {
      setError(null);
    }
  };

  // If not authenticated as Admin, show Admin Login view
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#110195]/95 via-[#1E1B4B] to-[#0F172A] text-white flex flex-col justify-center items-center p-4 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#FC9905]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="absolute top-6 left-6 z-20">
          <Link
            to="/admin/register"
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold flex items-center gap-2 border border-white/20 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#FC9905]" />
            <span>Retour à Register</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white/10 dark:bg-[#1E293B]/70 backdrop-blur-xl border border-white/20 rounded-3xl p-8 shadow-2xl relative z-10"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white mx-auto flex items-center justify-center shadow-lg border border-white/20 mb-4">
              <Settings className="w-8 h-8 text-[#FC9905]" />
            </div>
            <h1 className="text-2xl font-serif font-black text-white tracking-tight">
              SETTINGS ADMIN
            </h1>
            <p className="text-xs text-white/70 mt-1">
              Authentification administrateur requise pour les paramètres
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-3.5 bg-rose-500/20 border border-rose-500/40 rounded-xl flex items-center gap-2.5 text-rose-200 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{getUserFriendlyErrorMessage(error)}</span>
            </motion.div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Email Administrateur
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-white/50 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@overseastaffing.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/20 border border-white/15 text-white placeholder-white/40 focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-white/50 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-12 py-3 rounded-xl bg-black/20 border border-white/15 text-white placeholder-white/40 focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-xs text-white/50 hover:text-white cursor-pointer"
                >
                  {showPassword ? 'Masquer' : 'Afficher'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-xl bg-[#FC9905] hover:bg-[#e08804] text-white font-bold text-sm shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer mt-6"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connexion...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Se connecter</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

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
            adminEmail={admin?.email}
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
                     activeTab === 'assessment' ? (isFR ? '📝 Évaluations' : '📝 Assessments') :
                     (isFR ? '🛡️ Administrateurs' : '🛡️ Admin Accounts')}
                  </span>
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {language === 'FR' ? 'Panneau de configuration dédié Oversea Staffing Solutions' : 'Dedicated Settings & Configuration Panel Oversea Staffing Solutions'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={logout}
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
                  {activeTab === 'employee' && <EmployeeTab adminEmail={admin?.email} />}
                  {activeTab === 'links' && <LinksTab adminEmail={admin?.email} />}
                  {activeTab === 'history' && <HistoryTab />}
                  {activeTab === 'pin' && (
                    isPrincipalAdmin ? (
                      <PinTab adminEmail={admin?.email} />
                    ) : (
                      <div className="p-8 text-center text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900">
                        {isFR ? "Accès restreint. Seul l'administrateur principal peut accéder aux codes PIN." : "Restricted access. Only the principal admin can access PIN codes."}
                      </div>
                    )
                  )}
                  {activeTab === 'admin' && <AdminTab adminEmail={admin?.email} />}
                  {activeTab === 'assessment' && <AssessmentTab />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </main>
      </div>

    </div>
  );
}
