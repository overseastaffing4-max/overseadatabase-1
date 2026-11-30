import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { agentService, Agent } from '../../services/agentService';
import { pointageService } from '../../services/pointageService';
import { scheduleHistoryService } from '../../services/scheduleHistoryService';
import AttendanceTable from '../../components/ui/AttendanceTable';
import { AttendanceData, DayAttendance } from '../../types/attendance';
import { Search, FilterX, Users, Activity, CheckCircle2, Loader2, ArrowLeft, X, ChevronUp, ChevronDown, ShieldCheck, RefreshCw, Clock, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import AdminLogin from '../../components/admin/AdminLogin';
import AdminDrawer from '../../components/admin/AdminDrawer';
import { PinModal } from '../../components/ui/PinModal';
import { SessionPinLockModal } from '../../components/common/SessionPinLockModal';
import { siteService } from '../../services/siteService';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { INACTIVITY_STORAGE_KEYS } from '../../hooks/useInactivityTimer';
import { useSessionLock } from '../../hooks/useSessionLock';
import AutoLockCountdownModal from '../../components/common/AutoLockCountdownModal';

// ✅ Jours en français
const DAYS_FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export const formatDateToYYYYMMDD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ✅ Fonction pour obtenir la semaine ISO (YYYY-Www)
const getWeekString = (date: Date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
};

// ✅ Fonction pour obtenir le lundi d'une semaine ISO donnée (norme ISO 8601 exacte)
const getMondayFromWeekString = (weekStr: string): Date => {
  if (!weekStr) return new Date();
  const [yearStr, weekPart] = weekStr.split('-W');
  const year = parseInt(yearStr, 10);
  const week = parseInt(weekPart, 10);
  if (isNaN(year) || isNaN(week)) return new Date();

  // Le 4 janvier est toujours dans la semaine ISO 1
  const jan4 = new Date(year, 0, 4);
  const dayOfWeek = jan4.getDay() || 7;
  const monWeek1 = new Date(jan4);
  monWeek1.setDate(jan4.getDate() - dayOfWeek + 1);

  const monday = new Date(monWeek1);
  monday.setDate(monWeek1.getDate() + (week - 1) * 7);
  return monday;
};

export default function AgentAttendanceSheet() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [pointages, setPointages] = useState<Record<string, Record<string, { clock_in_time: string | null; clock_out_time: string | null }>>>({});
  const [corrections, setCorrections] = useState<Record<string, Record<string, {
    IN?: { heure_souhaitee: string | null; heure_originale?: string | null; created_at?: string; motif?: string };
    OUT?: { heure_souhaitee: string | null; heure_originale?: string | null; created_at?: string; motif?: string };
  }>>>({});
  const [historyVersion, setHistoryVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Attendance PIN Protection State
  const [isPinVerified, setIsPinVerified] = useState<boolean>(() => {
    return sessionStorage.getItem('attendance_pin_verified') === 'true';
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [storedPin, setStoredPin] = useState<string>('0000');
  const [isPinModalOpen, setIsPinModalOpen] = useState(true);
  const [isPinLoading, setIsPinLoading] = useState(false);

  // Fetch Attendance PIN from Supabase / cache on mount
  useEffect(() => {
    let isMounted = true;
    const fetchPin = async () => {
      try {
        const pin = await siteService.getAttendancePin();
        if (isMounted && pin) {
          setStoredPin(pin);
        }
      } catch (err) {
        console.warn('Erreur chargement code PIN attendance:', err);
      }
    };
    fetchPin();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleVerifyPin = async () => {
    setIsPinLoading(true);
    setPinError('');
    try {
      let currentExpectedPin = storedPin;
      try {
        const freshPin = await siteService.getAttendancePin();
        if (freshPin) {
          currentExpectedPin = freshPin;
          setStoredPin(freshPin);
        }
      } catch {
        // Fallback to storedPin
      }

      if (siteService.verifyPin(pinInput, currentExpectedPin)) {
        setIsPinVerified(true);
        sessionStorage.setItem('attendance_pin_verified', 'true');
        setPinError('');
        setPinInput('');
      } else {
        setPinError('Code PIN incorrect. Veuillez réessayer.');
        setPinInput('');
      }
    } finally {
      setIsPinLoading(false);
    }
  };

  const handleLockSheet = () => {
    sessionStorage.removeItem('attendance_pin_verified');
    setIsPinVerified(false);
    setIsPinModalOpen(true);
    setPinInput('');
    setPinError('');
  };

  // Inactivity auto-lock timer for Attendance (locks with SessionPinLockModal overlay)
  const {
    isLocked,
    isWarning: isAttendanceWarning,
    secondsRemaining: attendanceSecondsRemaining,
    unlock,
    resetTimer: resetAttendanceTimer,
    lockNow,
  } = useSessionLock({
    enabled: isPinVerified,
    storageKey: INACTIVITY_STORAGE_KEYS.ATTENDANCE,
    defaultMinutes: 5,
  });

  // Initialize schedule history listener to keep UI reactive
  useEffect(() => {
    const unsub = scheduleHistoryService.initScheduleHistory(() => {
      setHistoryVersion(v => v + 1);
    });
    return () => {
      unsub();
    };
  }, []);

  // Admin Auth & Drawer State
  const { admin, isAuthenticated, loading: authLoading, error: authError, login, logout, setError: setAuthError } = useAdminAuth();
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

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [presenceFilter, setPresenceFilter] = useState<'all' | 'present'>('all');
  
  // Date Management
  const [selectedWeek, setSelectedWeek] = useState<string>(getWeekString(new Date()));
  const todayStr = formatDateToYYYYMMDD(new Date());

  const weekDates = useMemo(() => {
    const dates = [];
    const monday = getMondayFromWeekString(selectedWeek);
    // S'assurer que c'est un lundi (si pas, ajuster)
    const currentDay = monday.getDay();
    if (currentDay !== 1) {
      const diff = 1 - currentDay;
      monday.setDate(monday.getDate() + diff);
    }
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      dates.push(d);
    }
    return dates;
  }, [selectedWeek]);

  const startDateStr = formatDateToYYYYMMDD(weekDates[0]);
  const endDateStr = formatDateToYYYYMMDD(weekDates[6]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fetchedAgents, fetchedPointages, fetchedCorrections] = await Promise.all([
        agentService.getAllAgents(),
        pointageService.getPointagesByDateRange(startDateStr, endDateStr),
        pointageService.getApprovedCorrectionsByDateRange(startDateStr, endDateStr),
      ]);

      setAgents(fetchedAgents);

      // Organize pointages by Agent -> Date
      const organizedPointages: Record<string, Record<string, { clock_in_time: string | null; clock_out_time: string | null }>> = {};
      fetchedPointages.forEach(p => {
        if (!organizedPointages[p.agent_id]) {
          organizedPointages[p.agent_id] = {};
        }
        organizedPointages[p.agent_id][p.date] = {
          clock_in_time: p.clock_in_time,
          clock_out_time: p.clock_out_time
        };
      });
      setPointages(organizedPointages);

      // Organize approved corrections by Agent -> Date -> { IN, OUT }
      const organizedCorrections: Record<string, Record<string, {
        IN?: { heure_souhaitee: string | null; heure_originale?: string | null; created_at?: string; motif?: string };
        OUT?: { heure_souhaitee: string | null; heure_originale?: string | null; created_at?: string; motif?: string };
      }>> = {};
      fetchedCorrections.forEach(c => {
        if (!organizedCorrections[c.agent_id]) {
          organizedCorrections[c.agent_id] = {};
        }
        if (!organizedCorrections[c.agent_id][c.date]) {
          organizedCorrections[c.agent_id][c.date] = {};
        }
        const isTypeIn = c.type === 'IN' || (c.type as string) === 'ENTREE' || (c.type as string) === 'DEBUT';
        const detail = {
          heure_souhaitee: c.heure_souhaitee || null,
          heure_originale: c.heure_originale || null,
          created_at: c.created_at,
          motif: c.motif || '',
        };
        if (isTypeIn) {
          organizedCorrections[c.agent_id][c.date].IN = detail;
        } else {
          organizedCorrections[c.agent_id][c.date].OUT = detail;
        }
      });
      setCorrections(organizedCorrections);

    } catch (err: any) {
      setError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.FETCH));
    } finally {
      setLoading(false);
    }
  }, [startDateStr, endDateStr]);

  useEffect(() => {
    if (isPinVerified) {
      fetchData();
    }
  }, [fetchData, isPinVerified]);

  // Derived State (Filtering agents)
  const filteredAgents = useMemo(() => {
    return agents.filter(agent => {
      const matchesSearch = 
        agent.nom?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        agent.prenom?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        agent.email?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const agentRoleNorm = agent.role?.toLowerCase() === 'manager' ? 'staff' : (agent.role?.toLowerCase() || 'agent');
      const matchesRole = 
        roleFilter === 'All' || 
        agentRoleNorm === roleFilter.toLowerCase() ||
        (roleFilter.toLowerCase() === 'staff' && agent.role?.toLowerCase() === 'manager');
      
      let matchesPresence = true;
      if (presenceFilter === 'present') {
        const hasP = pointages[agent.id]?.[todayStr]?.clock_in_time;
        const hasC = corrections[agent.id]?.[todayStr]?.IN?.heure_souhaitee;
        matchesPresence = !!hasP || !!hasC;
      }
      
      return matchesSearch && matchesRole && matchesPresence;
    }).sort((a, b) => {
      const nameA = `${a.prenom || ''} ${a.nom || ''}`.toLowerCase();
      const nameB = `${b.prenom || ''} ${b.nom || ''}`.toLowerCase();
      if (nameA < nameB) return -1;
      if (nameA > nameB) return 1;
      return 0;
    });
  }, [agents, searchQuery, roleFilter, presenceFilter, pointages, corrections, todayStr]);

  // ✅ Combine agents, pointages, and approved corrections into AttendanceData[] with historical schedule accuracy
  const attendanceData: AttendanceData[] = useMemo(() => {
    return filteredAgents.map(agent => {
      const days: Record<string, DayAttendance> = {};

      weekDates.forEach(date => {
        const dateStr = formatDateToYYYYMMDD(date);
        const p = pointages[agent.id]?.[dateStr];
        const corrInObj = corrections[agent.id]?.[dateStr]?.IN;
        const corrOutObj = corrections[agent.id]?.[dateStr]?.OUT;

        // ✅ Historical schedule lookup for this specific date
        const effectiveSchedule = scheduleHistoryService.getEffectiveSchedule(agent, dateStr);

        // ✅ Working day calculation according to historical schedule
        const jsDay = date.getDay(); // 0=Dim, 1=Lun, ..., 6=Sam
        const dayIndex = jsDay === 0 ? 6 : jsDay - 1;
        const dayName = DAYS_FR[dayIndex];

        let isWorkingDay = true;
        if (effectiveSchedule.jours_travailles && effectiveSchedule.jours_travailles.length > 0) {
          isWorkingDay = effectiveSchedule.jours_travailles.map(j => j.toLowerCase().trim()).includes(dayName);
        } else {
          isWorkingDay = jsDay >= 1 && jsDay <= 5;
        }

        const clockInTime = corrInObj?.heure_souhaitee !== undefined && corrInObj?.heure_souhaitee !== null
          ? corrInObj.heure_souhaitee 
          : (p?.clock_in_time || null);

        const clockOutTime = corrOutObj?.heure_souhaitee !== undefined && corrOutObj?.heure_souhaitee !== null
          ? corrOutObj.heure_souhaitee 
          : (p?.clock_out_time || null);

        days[dateStr] = {
          clockInTime,
          clockOutTime,
          isWorkingDay,
          isCorrectionIn: corrInObj !== undefined,
          isCorrectionOut: corrOutObj !== undefined,
          targetStart: effectiveSchedule.heure_debut,
          targetEnd: effectiveSchedule.heure_fin,
          correctionInDetails: corrInObj ? {
            created_at: corrInObj.created_at,
            heure_originale: corrInObj.heure_originale,
            heure_souhaitee: corrInObj.heure_souhaitee,
            motif: corrInObj.motif,
          } : undefined,
          correctionOutDetails: corrOutObj ? {
            created_at: corrOutObj.created_at,
            heure_originale: corrOutObj.heure_originale,
            heure_souhaitee: corrOutObj.heure_souhaitee,
            motif: corrOutObj.motif,
          } : undefined,
        };
      });

      return {
        agent,
        days,
      };
    });
  }, [filteredAgents, weekDates, pointages, corrections, historyVersion]);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchData();
    } finally {
      setIsRefreshing(false);
    }
  };

  // Helper pour convertir "HH:MM" en minutes
  const timeToMinutes = (timeStr: string): number => {
    if (!timeStr) return 0;
    const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
    const parts = clean.split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  // Calculate Stats
  const totalAgents = agents.length;
  const totalRegularAgents = agents.filter(a => (!a.role || a.role.toLowerCase() === 'agent')).length;
  const totalStaff = agents.filter(a => (a.role?.toLowerCase() === 'manager' || a.role?.toLowerCase() === 'staff')).length;
  
  const activeRegularAgents = agents.filter(a => a.actif !== false && (!a.role || a.role.toLowerCase() === 'agent'));
  const activeStaff = agents.filter(a => a.actif !== false && (a.role?.toLowerCase() === 'manager' || a.role?.toLowerCase() === 'staff'));

  const presentRegularAgents = activeRegularAgents.filter(a => {
    const hasP = pointages[a.id]?.[todayStr]?.clock_in_time;
    const hasC = corrections[a.id]?.[todayStr]?.IN?.heure_souhaitee;
    return !!hasP || !!hasC;
  }).length;

  const presentStaff = activeStaff.filter(a => {
    const hasP = pointages[a.id]?.[todayStr]?.clock_in_time;
    const hasC = corrections[a.id]?.[todayStr]?.IN?.heure_souhaitee;
    return !!hasP || !!hasC;
  }).length;

  const presentToday = agents.filter(a => {
    const hasP = pointages[a.id]?.[todayStr]?.clock_in_time;
    const hasC = corrections[a.id]?.[todayStr]?.IN?.heure_souhaitee;
    return !!hasP || !!hasC;
  }).length;

  // Calculate Late Today (ceux qui ont pointé en retard aujourd'hui selon l'horaire effectif d'aujourd'hui)
  const lateToday = useMemo(() => {
    return agents.filter(a => {
      const clockIn = corrections[a.id]?.[todayStr]?.IN?.heure_souhaitee || pointages[a.id]?.[todayStr]?.clock_in_time;
      if (!clockIn) return false;
      const effectiveSchedule = scheduleHistoryService.getEffectiveSchedule(a, todayStr);
      const targetStart = effectiveSchedule.heure_debut ? effectiveSchedule.heure_debut : '08:00';
      return timeToMinutes(clockIn) > timeToMinutes(targetStart);
    }).length;
  }, [agents, pointages, corrections, todayStr, historyVersion]);
  
  // Calculate weekly clock-ins
  const totalClockInsThisWeek = useMemo(() => {
    let count = 0;
    agents.forEach(agent => {
      weekDates.forEach(date => {
        const dateStr = formatDateToYYYYMMDD(date);
        const hasP = pointages[agent.id]?.[dateStr]?.clock_in_time;
        const hasC = corrections[agent.id]?.[dateStr]?.IN?.heure_souhaitee;
        if (hasP || hasC) count++;
      });
    });
    return count;
  }, [agents, weekDates, pointages, corrections]);

  const expectedClockIns = totalAgents * 5; // simplified assumption (5 days)
  const globalRate = expectedClockIns > 0 ? Math.round((totalClockInsThisWeek / expectedClockIns) * 100) : 0;

  // Search Match Tracking
  const currentMatchIndexRef = React.useRef(-1);
  const [matchStats, setMatchStats] = useState({ current: 0, total: 0 });

  const applyActiveHighlight = (currentIndex: number, matches: NodeListOf<Element>) => {
    matches.forEach((el, idx) => {
      if (idx === currentIndex) {
        el.classList.remove('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.add(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      } else {
        el.classList.add('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.remove(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      }
    });
  };

  useEffect(() => {
    currentMatchIndexRef.current = -1;
    const updateStats = () => {
      if (!searchQuery || !searchQuery.trim()) {
        setMatchStats({ current: 0, total: 0 });
        return;
      }
      const matches = document.querySelectorAll('.search-highlight-match');
      if (matches.length > 0) {
        currentMatchIndexRef.current = 0;
        applyActiveHighlight(0, matches);
        setMatchStats({ current: 1, total: matches.length });
        const firstMatch = matches[0] as HTMLElement;
        if (firstMatch) {
          firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }
      } else {
        setMatchStats({ current: 0, total: 0 });
      }
    };
    const t = setTimeout(updateStats, 80);
    return () => clearTimeout(t);
  }, [searchQuery, filteredAgents]);

  const navigateMatch = (direction: 'next' | 'prev') => {
    if (!searchQuery || !searchQuery.trim()) return;
    const matches = document.querySelectorAll('.search-highlight-match');
    if (matches.length === 0) return;
    
    let currentIndex = currentMatchIndexRef.current;
    if (direction === 'next') {
      currentIndex = currentIndex + 1;
      if (currentIndex >= matches.length || currentIndex < 0) currentIndex = 0;
    } else {
      currentIndex = currentIndex - 1;
      if (currentIndex < 0) currentIndex = matches.length - 1;
    }
    currentMatchIndexRef.current = currentIndex;
    
    applyActiveHighlight(currentIndex, matches);
    
    const activeMatch = matches[currentIndex] as HTMLElement;
    if (activeMatch) {
      const container = document.getElementById('table-scroll-container');
      if (container) {
        const elRect = activeMatch.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        if (elRect.top < containerRect.top || elRect.bottom > containerRect.bottom || elRect.left < containerRect.left || elRect.right > containerRect.right) {
          activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }
      } else {
        activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }
    }

    setMatchStats({ current: currentIndex + 1, total: matches.length });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      navigateMatch(e.key === 'ArrowDown' ? 'next' : 'prev');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      navigateMatch(e.shiftKey ? 'prev' : 'next');
    }
  };

  // Guard: if PIN not verified, show modal or locked screen
  if (!isPinVerified) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] text-gray-900 dark:text-gray-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
        {/* Background ambient lighting */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#110195]/15 dark:bg-[#110195]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/3 w-72 h-72 bg-[#FC9905]/15 rounded-full blur-3xl pointer-events-none" />

        {isPinModalOpen ? (
          <PinModal
            onVerify={handleVerifyPin}
            error={pinError}
            pinInput={pinInput}
            setPinInput={setPinInput}
            onClose={() => setIsPinModalOpen(false)}
            isLoading={isPinLoading}
          />
        ) : (
          <div className="relative bg-white dark:bg-[#1E293B] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-gray-200/80 dark:border-gray-700/80 text-center z-10 animate-in fade-in duration-200">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center mb-4 ring-4 ring-[#FC9905]/20 shadow-lg shadow-indigo-950/20">
              <Lock className="w-8 h-8 text-[#FC9905]" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-[#110195] dark:text-white mb-2">
              Page Verrouillée
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 leading-relaxed">
              La feuille de présence des agents est protégée. Vous devez entrer le code PIN pour afficher les statistiques et les pointages.
            </p>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setPinError('');
                  setIsPinModalOpen(true);
                }}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] transition-colors shadow-md shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2 text-sm"
              >
                <Lock className="w-4 h-4" />
                <span>Saisir le code PIN</span>
              </button>
              <Link
                to="/"
                className="w-full py-3 px-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium text-xs flex items-center justify-center gap-2 transition-colors block text-center"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour au tableau de bord</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] transition-colors duration-200 flex flex-col">
      {/* HEADER SECTION */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-24 pb-12 relative overflow-hidden shrink-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col gap-6 mb-4">
            <div className="max-w-4xl">
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <Link to="/" className="inline-flex items-center gap-2 text-white/70 hover:text-white transition-colors text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                </Link>
                <span className="text-white/30">•</span>
                <button
                  type="button"
                  onClick={handleOpenAdmin}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#110195]/80 hover:bg-[#110195] text-white transition-all border border-white/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer shadow-sm"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FC9905]" />
                  <span>Admin Panel</span>
                  {isAuthenticated && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
                  )}
                </button>
                <span className="text-white/30">•</span>
                <button
                  type="button"
                  onClick={handleLockSheet}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white/90 hover:text-white transition-all border border-white/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer shadow-sm"
                  title="Verrouiller la feuille de présence"
                >
                  <Lock className="w-3.5 h-3.5 text-[#FC9905]" />
                  <span>Verrouiller</span>
                </button>
              </div>
              <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#FC9905] leading-tight mb-2">
                Attendance Sheet
              </h1>
              <p className="text-lg text-white/90 font-light mb-8">
                Weekly view of all agents' clock in/out records
              </p>
              
              {/* Quick Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 w-full">
                <div 
                  onClick={() => { setRoleFilter('Agent'); setPresenceFilter('all'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all ${
                    roleFilter === 'Agent' && presenceFilter === 'all' 
                      ? 'bg-white/20 border-white/40 ring-1 ring-white/50' 
                      : 'bg-white/10 border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="w-10 h-10 bg-blue-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-blue-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Total Agent</p>
                    <p className="text-xl font-bold text-white">{totalRegularAgents}</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setRoleFilter('Staff'); setPresenceFilter('all'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all ${
                    roleFilter === 'Staff' && presenceFilter === 'all' 
                      ? 'bg-white/20 border-white/40 ring-1 ring-white/50' 
                      : 'bg-white/10 border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="w-10 h-10 bg-indigo-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-indigo-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Total Staff</p>
                    <p className="text-xl font-bold text-white">{totalStaff}</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setRoleFilter('All'); setPresenceFilter('present'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all ${
                    roleFilter === 'All' && presenceFilter === 'present' 
                      ? 'bg-white/20 border-white/40 ring-1 ring-white/50' 
                      : 'bg-white/10 border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="w-10 h-10 bg-emerald-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Present Today</p>
                    <p className="text-xl font-bold text-white">{presentToday}</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setRoleFilter('Agent'); setPresenceFilter('present'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all ${
                    roleFilter === 'Agent' && presenceFilter === 'present' 
                      ? 'bg-white/20 border-white/40 ring-1 ring-white/50' 
                      : 'bg-white/10 border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="w-10 h-10 bg-emerald-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Agent Present</p>
                    <p className="text-xl font-bold text-white">{presentRegularAgents}/{activeRegularAgents.length}</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setRoleFilter('Staff'); setPresenceFilter('present'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all ${
                    roleFilter === 'Staff' && presenceFilter === 'present' 
                      ? 'bg-white/20 border-white/40 ring-1 ring-white/50' 
                      : 'bg-white/10 border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="w-10 h-10 bg-emerald-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Staff Present</p>
                    <p className="text-xl font-bold text-white">{presentStaff}/{activeStaff.length}</p>
                  </div>
                </div>

                {/* Stat Late Today */}
                <div 
                  onClick={() => { setRoleFilter('All'); setPresenceFilter('all'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all bg-white/10 border-white/20 hover:bg-white/15`}
                >
                  <div className="w-10 h-10 bg-rose-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-rose-200" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Late Today</p>
                    <p className="text-xl font-bold text-white">{lateToday}</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setRoleFilter('All'); setPresenceFilter('all'); }}
                  className={`backdrop-blur-md border rounded-2xl p-3 flex items-center gap-3 w-full cursor-pointer transition-all bg-white/10 border-white/20 hover:bg-white/15`}
                >
                  <div className="w-10 h-10 bg-[#FC9905]/30 rounded-xl flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5 text-[#FC9905] brightness-125" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[10px] font-medium uppercase tracking-wider">Weekly Rate</p>
                    <p className="text-xl font-bold text-white">{globalRate}%</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* Filters and Controls */}
        <div className="flex flex-col lg:flex-row gap-4 mb-6">
          <div className="flex-1 flex gap-4 flex-col sm:flex-row items-stretch sm:items-center">
            {/* Admin Panel Button (à gauche de la barre de recherche) */}
            <button
              type="button"
              onClick={handleOpenAdmin}
              className="w-full sm:w-auto px-4 py-3 bg-[#110195] hover:bg-[#0d017a] text-white font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
              title="Open Admin Panel"
            >
              <ShieldCheck className="w-5 h-5 text-[#FC9905]" />
              <span>Admin Panel</span>
              {isAuthenticated && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
              )}
            </button>

            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search agents by name, email..."
                className="w-full pl-10 pr-32 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
              />
              {searchQuery && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
                    {matchStats.total > 0 ? `${matchStats.current || 1}/${matchStats.total}` : '0/0'}
                  </span>
                  <div className="flex flex-col border-l border-gray-200 dark:border-gray-700 pl-2">
                    <button onClick={() => navigateMatch('prev')} className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400"><ChevronUp className="w-3 h-3" /></button>
                    <button onClick={() => navigateMatch('next')} className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400"><ChevronDown className="w-3 h-3" /></button>
                  </div>
                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1"></div>
                  <button
                    onClick={() => setSearchQuery('')}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Refresh Button (à droite de la barre de recherche) */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || isRefreshing}
              className="w-full sm:w-auto px-4 py-3 bg-white dark:bg-[#1E293B] hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all duration-200 hover:border-[#FC9905] focus:ring-2 focus:ring-[#FC9905] active:scale-[0.98] cursor-pointer disabled:opacity-50 shrink-0 font-medium whitespace-nowrap"
              title="Refresh attendance records"
            >
              <RefreshCw className={`w-4 h-4 text-[#FC9905] ${loading || isRefreshing ? 'animate-spin' : ''}`} />
              <span className="text-sm font-semibold">Refresh</span>
            </button>
            
            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white shadow-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
            >
              <option value="All">All Roles</option>
              <option value="Agent">Agent</option>
              <option value="Staff">Staff</option>
            </select>
          </div>

          <div className="flex items-center gap-4">
            {/* Period Selector - Week Picker */}
            <input
              type="week"
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
              className="px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white shadow-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              title="Select a week"
            />
            
            {(searchQuery || roleFilter !== 'All' || presenceFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('All');
                  setPresenceFilter('all');
                }}
                className="p-3 text-red-500 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                title="Reset filters"
              >
                <FilterX className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Content Area */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl border border-red-100 dark:border-red-900/50">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-12 h-12 animate-spin text-[#FC9905] mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Loading attendance records...</p>
          </div>
        ) : (
          <AttendanceTable
            attendanceData={attendanceData}
            weekDates={weekDates}
            searchQuery={searchQuery}
          />
        )}
      </main>

      {/* Admin Login Modal */}
      <AdminLogin
        isOpen={isAdminLoginOpen}
        onClose={() => {
          setIsAdminLoginOpen(false);
          setAuthError(null);
        }}
        onLoginSuccess={handleLoginSuccess}
        loginFn={login}
        error={authError}
        loading={authLoading}
      />

      {/* Admin Drawer Shell */}
      <AdminDrawer
        isOpen={isAdminDrawerOpen}
        onClose={() => {
          setIsAdminDrawerOpen(false);
          fetchData();
        }}
        admin={admin}
        onLogout={() => {
          logout();
          setIsAdminDrawerOpen(false);
        }}
      />

      {/* Session Pin Lock Modal on inactivity timeout */}
      {isLocked && (
        <SessionPinLockModal
          pinType="attendance"
          title="Présences verrouillées"
          onSuccess={unlock}
        />
      )}

      {/* 30-Second Auto-Lock Countdown Warning Modal */}
      <AutoLockCountdownModal
        isOpen={isAttendanceWarning && !isLocked}
        secondsRemaining={attendanceSecondsRemaining}
        onStayLoggedIn={resetAttendanceTimer}
        onLockNow={lockNow}
        totalCountdown={30}
      />
    </div>
  );
}