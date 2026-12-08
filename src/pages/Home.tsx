import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Briefcase, 
  CalendarCheck, 
  Users, 
  FileCheck2, 
  ClipboardCheck,
  ArrowRight,
  Building2,
  Sun,
  Moon
} from 'lucide-react';
import Navbar from '../Navbar';

interface ModuleCard {
  id: string;
  to: string;
  icon: React.ElementType;
  title: string;
  description: string;
  subtitle: string;
  badge: string;
  buttonText: string;
}

export default function Home() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('theme') || localStorage.getItem('home_theme');
      if (saved) return saved === 'dark';
      return document.documentElement.classList.contains('dark');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
    try {
      const val = isDark ? 'dark' : 'light';
      localStorage.setItem('theme', val);
      localStorage.setItem('home_theme', val);
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  const modules: ModuleCard[] = [
    {
      id: 'projects',
      to: '/project',
      icon: Briefcase,
      title: 'Projects',
      subtitle: 'Management & Assignment',
      description: 'Manage projects, agent assignments, replacements, and operational logistics.',
      badge: 'Projects & Agents',
      buttonText: 'Access',
    },
    {
      id: 'attendance',
      to: '/attendance',
      icon: CalendarCheck,
      title: 'Attendance',
      subtitle: 'Clock In & Hours',
      description: 'Track agent attendance, work hours, punctuality, and time records.',
      badge: 'Real-time Tracking',
      buttonText: 'Access',
    },
    {
      id: 'register',
      to: '/admin/register',
      icon: Users,
      title: 'Register',
      subtitle: 'HR Records & Contracts',
      description: 'Access complete employee profiles, contracts, identity documents, and contact info.',
      badge: 'Employee Records',
      buttonText: 'Access',
    },
    {
      id: 'followup',
      to: '/followup',
      icon: FileCheck2,
      title: 'Follow-up',
      subtitle: 'Performance & Quality',
      description: 'Review agent field evaluations, fill follow-up sheets, and generate reports.',
      badge: 'Quality Sheets',
      buttonText: 'Access',
    },
    {
      id: 'assessment',
      to: '/assessment/settings',
      icon: ClipboardCheck,
      title: 'Assessment',
      subtitle: 'Candidate Tests',
      description: 'Manage candidate assessments, test links, scores, and evaluation questions.',
      badge: 'Candidate Tests',
      buttonText: 'Access',
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B0F19] text-gray-900 dark:text-gray-100 flex flex-col font-sans selection:bg-[#FC9905] selection:text-white transition-colors duration-300">
      {/* Top Navbar */}
      <Navbar
        rightContent={
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white/90 dark:bg-[#111827]/90 text-gray-700 dark:text-gray-200 hover:border-[#110195] dark:hover:border-[#FC9905] shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer text-xs font-semibold backdrop-blur-md"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-[#FC9905]" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#110195]" />
                <span>Dark</span>
              </>
            )}
          </button>
        }
      />

      {/* Hero Section */}
      <section className="relative min-h-[calc(100vh-80px)] pt-[120px] pb-16 overflow-hidden bg-white dark:bg-[#0B0F19] flex-1 flex flex-col justify-center transition-colors duration-300">
        {/* Subtle background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#FC9905]/5 dark:bg-[#FC9905]/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#110195]/5 dark:bg-[#110195]/20 rounded-full blur-3xl" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#110195] to-[#FC9905] text-white text-xs font-bold uppercase tracking-wider mb-6 shadow-md">
              <Building2 className="w-4 h-4 text-white" />
              <span>Oversea Staffing Solutions</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-bold leading-tight mb-4 bg-gradient-to-r from-[#110195] via-[#3a1ec4] to-[#FC9905] dark:from-[#60a5fa] dark:via-[#a78bfa] dark:to-[#FC9905] bg-clip-text text-transparent">
              Welcome to your platform
            </h1>

            <p className="text-base sm:text-lg text-gray-600 dark:text-gray-300 font-normal leading-relaxed max-w-2xl mx-auto">
              Choose a module to begin. Each section is protected by a secure PIN code.
            </p>
          </div>

          {/* 5 Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 max-w-7xl mx-auto w-full">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.id}
                  to={mod.to}
                  className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#111827] border-2 border-gray-200 dark:border-gray-800 shadow-md hover:shadow-2xl hover:border-[#110195] dark:hover:border-[#FC9905] transition-all duration-300 ease-out hover:-translate-y-2 cursor-pointer overflow-hidden"
                >
                  {/* Subtle top indicator on hover */}
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                  <div>
                    {/* Icon & Subtitle */}
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#110195]/10 to-[#FC9905]/10 dark:from-[#110195]/30 dark:to-[#FC9905]/20 border border-gray-200 dark:border-gray-700 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform duration-300">
                        <Icon className="w-7 h-7 text-[#110195] dark:text-[#FC9905]" />
                      </div>
                      <span className="text-xs font-semibold text-gray-400 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700">
                        {mod.subtitle}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 group-hover:text-[#110195] dark:group-hover:text-[#FC9905] transition-colors">
                      {mod.title}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">
                      {mod.description}
                    </p>
                  </div>

                  {/* Footer / Action */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800 mt-auto">
                    <span className="text-xs font-medium text-gray-400 dark:text-gray-500">
                      {mod.badge}
                    </span>
                    <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400 group-hover:text-[#FC9905] transition-colors font-bold text-xs uppercase tracking-wider">
                      <span>{mod.buttonText}</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-gray-200 dark:border-gray-800 py-6 text-center text-xs text-gray-400 dark:text-gray-500 bg-white dark:bg-[#0B0F19] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-gray-400 dark:text-gray-500 text-xs">© {new Date().getFullYear()} Oversea Staffing Solutions. All rights reserved.</p>
          <div className="flex items-center gap-4 text-gray-400 dark:text-gray-500">
            <Link to="/project" className="hover:text-gray-900 dark:hover:text-white transition-colors">Projects</Link>
            <span>·</span>
            <Link to="/attendance" className="hover:text-gray-900 dark:hover:text-white transition-colors">Attendance</Link>
            <span>·</span>
            <Link to="/admin/register" className="hover:text-gray-900 dark:hover:text-white transition-colors">Register</Link>
            <span>·</span>
            <Link to="/followup" className="hover:text-gray-900 dark:hover:text-white transition-colors">Follow-up</Link>
            <span>·</span>
            <Link to="/assessment/settings" className="hover:text-gray-900 dark:hover:text-white transition-colors">Assessment</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
