import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, Loader2, LogOut, LayoutDashboard, Globe, Key, History } from 'lucide-react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { auth } from './firebase';
import AdminProjects from './AdminProjects';
import AdminCredentials from './AdminCredentials';
import AdminHistory from './AdminHistory';

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  // App State
  const [activeTab, setActiveTab] = useState<'projects'|'credentials'|'history'>('projects');

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      console.error(err);
      setAuthError('Identifiants incorrects.');
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#020617] flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-[#FC9905]" />
      </div>
    );
  }

  // If not signed in, render auth UI
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#020617] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-xl w-full max-w-md overflow-hidden border border-gray-100 dark:border-gray-800"
        >
          <div className="p-8 text-center bg-gradient-to-br from-[#110195] to-[#FC9905]/80 text-white relative">
            <div className="mx-auto w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mb-4">
              <KeyRound className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold">Portail Admin</h2>
            <p className="text-white/80 text-sm mt-1">Gestion des projets</p>
          </div>
          
          <div className="p-8">
            <form onSubmit={handleAuthSubmit} className="space-y-5">
              {authError && (
                <div className="p-4 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium border border-red-100 dark:border-red-800/50">
                  {authError}
                </div>
              )}
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Adresse e-mail</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none transition-shadow"
                  placeholder="admin@example.com"
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Mot de passe</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none transition-shadow"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={isAuthSubmitting}
                className="w-full py-3.5 bg-gradient-to-r from-[#110195] to-[#FC9905] text-white font-bold rounded-xl hover:shadow-lg hover:shadow-[#110195]/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isAuthSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Se Connecter'}
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    );
  }

  // Render dashboard when authenticated
  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#020617] flex flex-col md:flex-row">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-72 bg-[#110195] text-white flex flex-col shrink-0">
        <div className="p-6 sm:p-8 flex-1 overflow-y-auto">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FC9905] to-amber-600 flex items-center justify-center shadow-lg">
              <KeyRound className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Portail Admin</h2>
              <p className="text-xs text-indigo-200/80 font-medium">Connecté</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {/* Projects Tab */}
            <button
              onClick={() => setActiveTab('projects')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-semibold text-sm group ${
                activeTab === 'projects'
                  ? 'bg-gradient-to-r from-[#FC9905] to-[#f39100] text-slate-950 shadow-lg shadow-amber-500/20 font-bold'
                  : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <LayoutDashboard className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${activeTab === 'projects' ? 'text-slate-950' : 'text-amber-400'}`} />
                <span className="truncate">Projets</span>
              </div>
            </button>

            {/* Credentials Tab */}
            <button
              onClick={() => setActiveTab('credentials')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-semibold text-sm group ${
                activeTab === 'credentials'
                  ? 'bg-gradient-to-r from-[#FC9905] to-[#f39100] text-slate-950 shadow-lg shadow-amber-500/20 font-bold'
                  : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Key className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${activeTab === 'credentials' ? 'text-slate-950' : 'text-amber-400'}`} />
                <span className="truncate">Codes PIN</span>
              </div>
            </button>

            {/* History Tab */}
            <button
              onClick={() => setActiveTab('history')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-semibold text-sm group ${
                activeTab === 'history'
                  ? 'bg-gradient-to-r from-[#FC9905] to-[#f39100] text-slate-950 shadow-lg shadow-amber-500/20 font-bold'
                  : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <History className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${activeTab === 'history' ? 'text-slate-950' : 'text-amber-400'}`} />
                <span className="truncate">Historique d'audit</span>
              </div>
            </button>
          </nav>

          {/* Link back to public site */}
          <div className="mt-8 pt-6 border-t border-white/10">
            <a
              href="/"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-200/80 hover:bg-white/10 hover:text-white transition-all group"
            >
              <Globe className="w-4 h-4 text-amber-400 shrink-0 group-hover:rotate-12 transition-transform" />
              <span>Voir le site</span>
            </a>
          </div>
        </div>

        {/* Bottom User Bar */}
        <div className="p-4 sm:p-6 bg-slate-950/20 backdrop-blur-md border-t border-white/5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">Admin</p>
              <p className="text-[10px] text-indigo-200/60 truncate">{currentUser.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-indigo-200 hover:bg-red-500/20 hover:text-red-400 rounded-lg transition-colors group shrink-0"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Right Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto overflow-x-hidden">
        {/* Header */}
        <header className="bg-white/80 dark:bg-[#1E293B]/80 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-6 lg:px-10 py-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-0 z-20">
          <div>
            <h1 className="text-2xl font-bold text-[#110195] dark:text-white tracking-tight">
              {activeTab === 'projects' && 'Gestion des Projets'}
              {activeTab === 'credentials' && 'Gestion des Accès PIN'}
              {activeTab === 'history' && "Historique d'Audit"}
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {activeTab === 'projects' && "Gérez la liste des projets, assignations et équipements de l'entreprise."}
              {activeTab === 'credentials' && "Gérez les codes PIN de sécurité et attribuez les rôles d'administration."}
              {activeTab === 'history' && "Consultez l'historique complet des actions effectuées sur le site."}
            </p>
          </div>
        </header>

        {/* Tab Contents */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'projects' && (
              <motion.div
                key="projects"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <AdminProjects />
              </motion.div>
            )}
            {activeTab === 'credentials' && (
              <motion.div
                key="credentials"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <AdminCredentials />
              </motion.div>
            )}
            {activeTab === 'history' && (
              <motion.div
                key="history"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <AdminHistory />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
