// src/Navbar.tsx
import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ShieldCheck, Calendar, Settings } from 'lucide-react';
import { useAdminAuth } from './hooks/useAdminAuth';
import AdminLogin from './components/admin/AdminLogin';
import AdminDrawer from './components/admin/AdminDrawer';

export default function Navbar({ rightContent }: { rightContent?: React.ReactNode } = {}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();

  const { admin, isAuthenticated, loading, error, login, logout, setError } = useAdminAuth();
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (location.pathname.startsWith('/admin-panel')) {
    return null;
  }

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
    <>
      <header
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${
          isScrolled 
            ? 'h-[80px] md:h-[90px] bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md shadow-md dark:shadow-black/50' 
            : 'h-[110px] md:h-[140px] bg-transparent'
        }`}
        style={{ borderBottom: isScrolled ? '1px solid rgba(148, 163, 184, 0.1)' : '1px solid transparent' }}
      >
        <nav role="navigation" aria-label="Main navigation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
          <div className="flex justify-between items-center h-full">
            {/* Logo */}
            <Link to="/" className="flex-shrink-0 flex items-center group" title="Oversea Staffing Solutions">
              <div className="bg-white/80 dark:bg-white/90 backdrop-blur-md px-2 py-1 sm:px-2.5 sm:py-1 rounded-xl shadow-sm border border-white/60 dark:border-white/40 transition-all duration-300 group-hover:shadow-md group-hover:scale-[1.02] flex items-center justify-center">
                <img
                  src="https://i.postimg.cc/xjL3Jnyp/profl-simple.png"
                  alt="Oversea Staffing Solutions logo"
                  className={`w-auto object-contain transition-all duration-300 ${isScrolled ? 'h-[52px] md:h-[65px]' : 'h-[68px] md:h-[95px]'}`}
                  referrerPolicy="no-referrer"
                />
              </div>
            </Link>

            {rightContent && (
              <div className="flex items-center">
                {rightContent}
              </div>
            )}
          </div>
        </nav>
      </header>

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
    </>
  );
}
