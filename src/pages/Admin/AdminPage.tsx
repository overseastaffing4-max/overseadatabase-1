// src/pages/Admin/AdminPage.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Users, 
  FileCheck2, 
  ShieldCheck, 
  LogOut, 
  X, 
  Menu, 
  ArrowLeft, 
  ChevronRight, 
  Lock,
  Mail,
  KeyRound,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { AdminTab } from '../../types/admin';
import UsersTab from '../../components/admin/UsersTab';
import CorrectionsTab from '../../components/admin/CorrectionsTab';
import AdminsTab from '../../components/admin/AdminsTab';
import HistoryTab from '../../components/admin/HistoryTab';
import SettingsTab from '../../components/admin/SettingsTab';
import { Layers, Settings } from 'lucide-react';
import { pointageService } from '../../services/pointageService';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';

export default function AdminPage() {
  const { admin, isAuthenticated, loading, error, login, logout, setError } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as AdminTab;
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTab>(
    tabParam === 'corrections' ? 'corrections' : 'users'
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);

  // Login form state (if not authenticated)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sync tab with URL
  const handleTabChange = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (tabParam === 'users' || tabParam === 'corrections' || tabParam === 'admins' || tabParam === 'history' || tabParam === 'settings') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Fetch pending corrections count
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    const fetchPending = async () => {
      try {
        const pending = await pointageService.getPendingCorrections();
        if (isMounted) {
          setPendingCount(pending.length);
        }
      } catch (e) {
        console.warn('Erreur count pending:', e);
      }
    };
    fetchPending();
    const interval = setInterval(fetchPending, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isAuthenticated, activeTab]);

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

  // If not authenticated, render Admin Login screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#110195]/95 via-[#1E1B4B] to-[#0F172A] text-white flex flex-col justify-center items-center p-4 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#FC9905]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-80 h-80 bg-[#110195]/40 rounded-full blur-3xl pointer-events-none" />

        {/* Back Link */}
        <div className="absolute top-6 left-6 z-20">
          <Link
            to="/"
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold flex items-center gap-2 border border-white/20 transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-[#FC9905]" />
            <span>Retour à l'application</span>
          </Link>
        </div>

        {/* Login Box */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white/10 dark:bg-[#1E293B]/70 backdrop-blur-xl border border-white/20 rounded-3xl p-8 shadow-2xl relative z-10"
        >
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white mx-auto flex items-center justify-center shadow-lg border border-white/20 mb-4">
              <ShieldCheck className="w-8 h-8 text-[#FC9905]" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              ADMIN PANEL
            </h1>
            <p className="text-xs text-white/70 mt-1">
              Authentification administrateur requise
            </p>
          </div>

          {/* Error message */}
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

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Adresse Email Admin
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
                  className="absolute right-3.5 top-3 text-xs text-white/50 hover:text-white"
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
                  <span>Connexion en cours...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Accéder à l'administration</span>
                </>
              )}
            </button>
          </form>

          {/* Hint */}
          <div className="mt-6 pt-4 border-t border-white/10 text-center">
            <span className="text-[11px] text-white/50">
              Session sécurisée avec hachage SHA-256
            </span>
          </div>
        </motion.div>
      </div>
    );
  }

  const navItems = [
    {
      id: 'users' as AdminTab,
      label: 'Users',
      subtitle: 'Agents, rôles & horaires',
      icon: Users,
      color: 'text-[#110195] dark:text-blue-400',
      bgActive: 'bg-blue-500/10 text-blue-900 dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
      badge: null,
    },
    {
      id: 'corrections' as AdminTab,
      label: 'Corrections',
      subtitle: 'Approbation des pointages',
      icon: FileCheck2,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
      badge: pendingCount > 0 ? pendingCount : null,
    },
    {
      id: 'admins' as AdminTab,
      label: ' Admins',
      subtitle: 'Gestion des administrateurs',
      icon: ShieldCheck,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
      badge: null,
    },
    {
      id: 'history' as AdminTab,
      label: ' History',
      subtitle: "Journal d'audit & logs",
      icon: Layers,
      color: 'text-[#110195] dark:text-[#FC9905]',
      bgActive: 'bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-blue-200 border-blue-300 dark:border-blue-700/60',
      badge: null,
    },
    {
      id: 'settings' as AdminTab,
      label: 'Paramètres',
      subtitle: 'Code PIN & Configuration',
      icon: Settings,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60',
      badge: null,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col pt-0">
      
      {/* Mobile Top Navbar */}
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
              Admin Panel
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/attendance"
            className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Présences</span>
          </Link>
        </div>
      </header>

      {/* Main Layout (Sidebar Left + Content Right) */}
      <div className="flex-1 flex flex-col md:flex-row w-full max-w-[1600px] mx-auto">
        
        {/* Left Sidebar */}
        <aside
          className={`
            fixed md:sticky top-0 z-30 h-screen w-72 lg:w-80 bg-white dark:bg-[#1E293B] border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-transform duration-300
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          `}
        >
          {/* Sidebar Top / Brand */}
          <div className="p-6 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between mb-4">
              <Link to="/" className="flex items-center gap-2.5 group">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-5 h-5 text-[#FC9905]" />
                </div>
                <div>
                  <h1 className="font-extrabold text-base text-gray-900 dark:text-white tracking-tight flex items-center gap-1.5">
                    <span>Admin Panel</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#FC9905]/20 text-[#FC9905] font-bold">PRO</span>
                  </h1>
                  <span className="text-[11px] text-gray-400 font-medium block">
                    Oversea ClockIn Administration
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

            {/* Back to Attendance / Dashboard Button */}
            <div className="space-y-1.5">
              <Link
                to="/attendance"
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-2">
                  <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
                  <span>Feuille de Présence</span>
                </div>
                <span className="text-[10px] bg-white dark:bg-gray-700 px-1.5 py-0.5 rounded-md font-mono text-gray-500">TAB</span>
              </Link>
            </div>
          </div>

          {/* Navigation Links (Tabs) */}
          <div className="p-4 space-y-2 flex-1 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">
              Menu Administration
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

                  <div className="flex items-center gap-1.5">
                    {item.badge !== null && item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-white animate-pulse">
                        {item.badge}
                      </span>
                    )}
                    {isActive && (
                      <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sidebar Footer: Admin Session & Logout */}
          <div className="p-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
            <div className="p-3 bg-gradient-to-br from-[#110195]/10 to-[#FC9905]/10 border border-blue-200/60 dark:border-blue-900/40 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
                    {admin?.email || 'admin@overseastaffing.com'}
                  </div>
                  <span className="text-[10px] font-extrabold text-[#110195] dark:text-[#FC9905] uppercase tracking-wide">
                    {admin?.role || 'Super Admin'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={logout}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Déconnexion"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-h-[calc(100vh-60px)] md:min-h-screen">
          <div className="max-w-6xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                {activeTab === 'users' && <UsersTab />}
                {activeTab === 'corrections' && <CorrectionsTab />}
                {activeTab === 'admins' && <AdminsTab currentAdminEmail={admin?.email || ''} />}
                {activeTab === 'history' && <HistoryTab />}
                {activeTab === 'settings' && <SettingsTab currentAdminEmail={admin?.email || ''} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

      </div>
    </div>
  );
}
