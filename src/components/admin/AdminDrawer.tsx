// src/components/admin/AdminDrawer.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  FileCheck2, 
  ShieldCheck, 
  LogOut, 
  X, 
  Menu, 
  ArrowLeft, 
  ChevronRight, 
  Sparkles,
  Lock,
  Clock,
  Layers
} from 'lucide-react';
import { AdminUser, AdminTab } from '../../types/admin';
import UsersTab from './UsersTab';
import CorrectionsTab from './CorrectionsTab';
import AdminsTab from './AdminsTab';
import HistoryTab from './HistoryTab';
import SettingsTab from './SettingsTab';
import { pointageService } from '../../services/pointageService';
import { Settings } from 'lucide-react';

interface AdminDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  admin: AdminUser | null;
  onLogout: () => void;
}

export default function AdminDrawer({
  isOpen,
  onClose,
  admin,
  onLogout,
}: AdminDrawerProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch pending corrections count for badge
  useEffect(() => {
    if (!isOpen) return;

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
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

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
      label: 'Admins',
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
    <div className="fixed inset-0 z-[100] flex bg-black/60 backdrop-blur-md animate-in fade-in duration-200 overflow-hidden">
      {/* Main Drawer Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 10 }}
        transition={{ duration: 0.2 }}
        className="w-full h-full bg-[#F8FAFC] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex flex-col overflow-hidden"
      >
        {/* Top Header for Mobile */}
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
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Fermer le panneau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Content Layout (Sidebar Left + Content Right) */}
        <div className="flex-1 flex flex-col md:flex-row w-full h-full overflow-hidden">
          
          {/* Left Sidebar */}
          <aside
            className={`
              fixed md:static inset-y-0 left-0 z-30 w-72 lg:w-80 bg-white dark:bg-[#1E293B] border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-transform duration-300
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
                      <span>Admin Panel</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#FC9905]/20 text-[#FC9905] font-bold">PRO</span>
                    </h1>
                    <span className="text-[11px] text-gray-400 font-medium block">
                      Oversea ClockIn Administration
                    </span>
                  </div>
                </div>

                {/* Mobile close */}
                <button 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="md:hidden p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Back / Close button */}
              <button
                type="button"
                onClick={onClose}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/80 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold border border-gray-200/80 dark:border-gray-700/60 flex items-center justify-between transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <ArrowLeft className="w-4 h-4 text-[#FC9905] group-hover:-translate-x-0.5 transition-transform" />
                  <span>Retour à l'application</span>
                </div>
                <span className="text-[10px] bg-white dark:bg-gray-700 px-2 py-0.5 rounded-md font-mono text-gray-500">ESC</span>
              </button>
            </div>

            {/* Sidebar Navigation Tabs */}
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
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`
                      w-full text-left p-3.5 rounded-2xl flex items-center justify-between border transition-all duration-200 cursor-pointer
                      ${isActive 
                        ? `${item.bgActive} shadow-xs font-bold` 
                        : 'bg-transparent border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 font-medium'}
                    `}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-2xs relative ${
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
              {/* Admin Session Info */}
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
                  onClick={onLogout}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="Déconnexion"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* Right Main Content Area */}
          <main className="flex-1 h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-6xl mx-auto pb-12">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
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
      </motion.div>
    </div>
  );
}
