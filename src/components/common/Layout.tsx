// src/components/common/Layout.tsx
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Settings, Users, FileCheck2, LogIn } from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import AdminLogin from '../admin/AdminLogin';
import AdminDrawer from '../admin/AdminDrawer';

interface LayoutProps {
  children: React.ReactNode;
  showAdminButton?: boolean;
}

export default function Layout({ children, showAdminButton = true }: LayoutProps) {
  const location = useLocation();
  const { admin, isAuthenticated, loading, error, login, logout, setError } = useAdminAuth();
  
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);

  const handleOpenAdmin = () => {
    if (isAuthenticated && admin) {
      setIsAdminDrawerOpen(true);
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const handleLoginSuccess = () => {
    setIsAdminLoginOpen(false);
    setIsAdminDrawerOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#020617] text-gray-900 dark:text-gray-100 flex flex-col">
      {/* Top Bar if applicable */}
      <header className="bg-white/80 dark:bg-[#1E293B]/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 sticky top-0 z-40 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="bg-white/80 dark:bg-white/90 backdrop-blur-md px-2 py-1 rounded-xl shadow-xs border border-white/60 dark:border-white/40 flex items-center justify-center">
              <img
                src="https://i.postimg.cc/xjL3Jnyp/profl-simple.png"
                alt="Oversea Staffing Solutions"
                className="h-10 sm:h-12 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-bold text-lg text-gray-900 dark:text-white hidden sm:inline">
              Oversea ClockIn
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {showAdminButton && (
            <button
              type="button"
              onClick={handleOpenAdmin}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#110195] hover:bg-[#0d017a] text-white text-xs font-bold shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#FC9905]" />
              <span>Admin Panel</span>
              {isAuthenticated && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
          )}

          <Link
            to="/project/settings"
            className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Paramètres"
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="flex-1 flex flex-col">
        {children}
      </main>

      {/* Admin Login Modal */}
      <AdminLogin
        isOpen={isAdminLoginOpen}
        onClose={() => {
          setIsAdminLoginOpen(false);
          setError(null);
        }}
        onLoginSuccess={handleLoginSuccess}
        loginFn={login}
        error={error}
        loading={loading}
      />

      {/* Admin Drawer Shell */}
      <AdminDrawer
        isOpen={isAdminDrawerOpen}
        onClose={() => setIsAdminDrawerOpen(false)}
        admin={admin}
        onLogout={() => {
          logout();
          setIsAdminDrawerOpen(false);
        }}
      />
    </div>
  );
}
