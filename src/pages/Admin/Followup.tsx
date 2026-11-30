// src/pages/Admin/Followup.tsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import {
  ClipboardList, Lock, Loader2,
  CheckCircle2, Video, CircleX, CircleCheck, Eye, ChevronRight,
  AlertTriangle, Trash2, Pencil, ArrowLeft,
} from 'lucide-react';
import { supabase } from '../../services/supabase';
import { todayLocal, formatLocalDate } from '../../utils/dateUtils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  followupService,
  FollowupWithStats,
  FollowupTaskItem,
  type Assessment,
  type Interview,
} from '../../services/followupService';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { MESSAGES } from '../../utils/messages';

import { FollowupStats } from '../../components/admin/followup/FollowupStats';
import { FollowupSearchBar } from '../../components/admin/followup/FollowupSearchBar';
import { FollowupTable } from '../../components/admin/followup/FollowupTable';
import { FollowupDetailsModal } from '../../components/admin/followup/FollowupDetailsModal';
import { AddFollowupModal } from '../../components/admin/followup/AddFollowupModal';
import { AddAssessmentModal } from '../../components/admin/followup/AddAssessmentModal';
import { AddInterviewModal } from '../../components/admin/followup/AddInterviewModal';
import { PendingAlertsPopup } from '../../components/admin/followup/PendingAlertsPopup';
import { OverdueTasksPopup } from '../../components/admin/followup/OverdueTasksPopup';
import { AllTasksModal } from '../../components/admin/followup/AllTasksModal';
import { usePendingAlerts } from '../../hooks/usePendingAlerts';
import { useFollowupLanguage } from '../../contexts/FollowupLanguageContext';

export default function Followup() {
  const { language, setLanguage, t } = useFollowupLanguage();
  const [followups, setFollowups] = useState<FollowupWithStats[]>([]);
  const [tasks, setTasks] = useState<FollowupTaskItem[]>([]);
  const [isAllTasksModalOpen, setIsAllTasksModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Overdue tasks popup state
  const [showOverduePopup, setShowOverduePopup] = useState(false);

  // Quick edit modal from Tasks card or Overdue popup
  const [quickEditTask, setQuickEditTask] = useState<{
    type: 'assessment' | 'interview';
    fullObject: Assessment | Interview;
    followup_id: string;
    organization_name: string;
    targetStatus: 'not_completed' | 'done';
  } | null>(null);

  const [stats, setStats] = useState({
    total: 0, inProgress: 0, completed: 0, rejected: 0,
    upcomingToday: 0, interviewsToday: 0, assessmentsToday: 0, notQualifiedCount: 0, avgScore: 0,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [assessmentFilter, setAssessmentFilter] = useState('all');
  const [interviewFilter, setInterviewFilter] = useState('all');

  const currentMatchIndexRef = useRef(-1);
  const [matchStats, setMatchStats] = useState({ current: 0, total: 0 });

  const [viewingFollowup, setViewingFollowup] = useState<FollowupWithStats | null>(null);
  const [isAddingFollowup, setIsAddingFollowup] = useState(false);

  // Chantier 3: Edit and Delete state
  const [editingFollowup, setEditingFollowup] = useState<FollowupWithStats | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    followup: FollowupWithStats;
    action: 'direct' | 'request' | 'approve';
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Retrieve admin session
  const session = useMemo(() => {
    try {
      const raw =
        sessionStorage.getItem('followup_settings_session') ||
        sessionStorage.getItem('super_admin_session') ||
        sessionStorage.getItem('project_session') ||
        '{}';
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, []);

  const adminEmail = (session?.email || session?.nameUser || session?.name_user || '').toLowerCase().trim();
  const currentRole = String(session?.role || '').toLowerCase().trim();
  const PRINCIPAL_ROLES = ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'];
  const PRINCIPAL_EMAILS = [
    'mikethompson@overseastaffingsolutions.com',
    'rodney@overseastaffingsolutions.com',
  ];
  const isPrincipal = PRINCIPAL_ROLES.includes(currentRole) || PRINCIPAL_EMAILS.includes(adminEmail);
  const isAuthVerified = sessionStorage.getItem('followup_settings_authenticated') === 'true';

  // Hook for today alerts
  const { pendingItems, showPopup, handleClose, refreshAlerts } = usePendingAlerts(adminEmail);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fetchedFollowups, fetchedStats, fetchedTasks] = await Promise.all([
        followupService.getAllFollowupsWithStats(),
        followupService.getStats(),
        followupService.getUpcomingTasks(),
      ]);
      setFollowups(fetchedFollowups);
      setStats(fetchedStats);
      setTasks(fetchedTasks);
    } catch (err: any) {
      setError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.FETCH));
    } finally {
      setLoading(false);
    }
  }, []);

  const [todayStats, setTodayStats] = useState<{
    total: number;
    completed: number;
  }>({ total: 0, completed: 0 });

  const fetchTasks = useCallback(async () => {
    try {
      const fetchedTasks = await followupService.getUpcomingTasks();
      setTasks(fetchedTasks);

      const today = todayLocal();
      const { data: allAssessmentsToday } = await supabase
        .from('organization_assessments')
        .select('id, assessment_status, assessment_date, assessment_deadline')
        .or(`assessment_deadline.eq.${today},and(assessment_deadline.is.null,assessment_date.eq.${today})`);

      const { data: allInterviewsToday } = await supabase
        .from('organization_interviews')
        .select('id, interview_status, interview_date')
        .eq('interview_date', today);

      const allAssessments = allAssessmentsToday || [];
      const allInterviews = allInterviewsToday || [];

      const totalToday = allAssessments.length + allInterviews.length;
      const completedToday =
        allAssessments.filter((a: any) => a.assessment_status === 'done' || a.assessment_status === 'completed').length +
        allInterviews.filter((i: any) => i.interview_status === 'done' || i.interview_status === 'completed').length;

      setTodayStats({
        total: totalToday,
        completed: completedToday,
      });
    } catch (err) {
      console.warn('Error loading tasks:', err);
    }
  }, []);

  const handleOpenTaskDetails = async (task: { followup_id: string; type: 'assessment' | 'interview' }) => {
    try {
      const followup = await followupService.getFollowupById(task.followup_id);
      if (!followup) {
        alert('Follow-up not found.');
        return;
      }
      const withStats = followups.find((f) => f.id === task.followup_id);
      const target =
        withStats || {
          ...followup,
          messages_count: 0,
          assessments_count: 0,
          assessments_done: 0,
          assessments_upcoming: 0,
          assessments_not_completed: 0,
          interviews_count: 0,
          interviews_done: 0,
          interviews_upcoming: 0,
          interviews_not_completed: 0,
        };
      setViewingFollowup(target as FollowupWithStats);
    } catch (err) {
      console.error(err);
      alert('Error loading follow-up details.');
    }
  };

  const handleQuickStatusChange = (
    e: React.MouseEvent,
    task: FollowupTaskItem,
    targetStatus: 'not_completed' | 'done'
  ) => {
    e.stopPropagation();
    if (!task.fullObject) return;
    setQuickEditTask({
      type: task.type,
      fullObject: task.fullObject,
      followup_id: task.followup_id,
      organization_name: task.organization_name,
      targetStatus,
    });
  };

  useEffect(() => {
    fetchData();
    fetchTasks();
  }, [fetchData, fetchTasks]);

  useEffect(() => {
    const handleFocus = () => {
      fetchTasks();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchTasks]);

  useEffect(() => {
    const checkOverdue = async () => {
      const today = todayLocal();
      try {
        const [ass, int] = await Promise.all([
          supabase
            .from('organization_assessments')
            .select('id', { count: 'exact', head: true })
            .eq('assessment_status', 'upcoming')
            .lt('assessment_date', today),
          supabase
            .from('organization_interviews')
            .select('id', { count: 'exact', head: true })
            .eq('interview_status', 'upcoming')
            .lt('interview_date', today),
        ]);
        const total = (ass.count || 0) + (int.count || 0);
        if (total > 0) {
          setShowOverduePopup(true);
        }
      } catch (err) {
        console.warn('Erreur check overdue:', err);
      }
    };
    const timer = setTimeout(checkOverdue, 1500);
    return () => clearTimeout(timer);
  }, []);

  // ============================================================
  // Chantier 3: Edit and Delete Handlers
  // ============================================================
  const handleEditFollowup = (f: FollowupWithStats) => {
    setEditingFollowup(f);
  };

  const handleDeleteClick = (f: FollowupWithStats) => {
    if (f.delete_pending) {
      if (isPrincipal) {
        setDeleteConfirm({ followup: f, action: 'approve' });
      } else {
        alert(`Deletion requested by ${f.delete_requested_by || 'an administrator'}. Awaiting principal approval.`);
      }
    } else {
      setDeleteConfirm({ followup: f, action: isPrincipal ? 'direct' : 'request' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setSaving(true);
    try {
      const { followup, action } = deleteConfirm;
      if (action === 'direct' || action === 'approve') {
        await followupService.deleteFollowup(followup.id, adminEmail);
      } else if (action === 'request') {
        await followupService.requestDeleteFollowup(followup.id, adminEmail);
      }
      setDeleteConfirm(null);
      await fetchData();
      await fetchTasks();
    } catch (err: any) {
      alert('Error: ' + (err?.message || 'Failed to process deletion.'));
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // FILTERED DATA
  // ============================================================
  const filteredFollowups = useMemo(() => {
    return followups.filter(f => {
      const q = (searchQuery || '').toLowerCase().trim();
      const matchesSearch = !q ||
        (f.organization_name || '').toLowerCase().includes(q) ||
        (f.person_name || '').toLowerCase().includes(q) ||
        (f.user_name || '').toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'all' || f.status === statusFilter;

      let matchesAssessment = true;
      if (assessmentFilter === 'has_upcoming') matchesAssessment = f.assessments_upcoming > 0;
      else if (assessmentFilter === 'has_done') matchesAssessment = f.assessments_done > 0;
      else if (assessmentFilter === 'has_not_completed') matchesAssessment = f.assessments_not_completed > 0;
      else if (assessmentFilter === 'has_not_qualified') matchesAssessment = (f.assessments_not_qualified || 0) > 0;
      else if (assessmentFilter === 'none') matchesAssessment = f.assessments_count === 0;

      let matchesInterview = true;
      if (interviewFilter === 'has_upcoming') matchesInterview = f.interviews_upcoming > 0;
      else if (interviewFilter === 'has_done') matchesInterview = f.interviews_done > 0;
      else if (interviewFilter === 'has_not_completed') matchesInterview = f.interviews_not_completed > 0;
      else if (interviewFilter === 'has_not_qualified') matchesInterview = (f.interviews_not_qualified || 0) > 0;
      else if (interviewFilter === 'none') matchesInterview = f.interviews_count === 0;

      return matchesSearch && matchesStatus && matchesAssessment && matchesInterview;
    });
  }, [followups, searchQuery, statusFilter, assessmentFilter, interviewFilter]);

  // ============================================================
  // SEARCH HIGHLIGHT
  // ============================================================
  const applyActiveHighlight = (currentIndex: number, matches: NodeListOf<Element>) => {
    matches.forEach((el, idx) => {
      if (idx === currentIndex) {
        el.classList.add('bg-[#110195]', 'text-white', 'ring-4', 'ring-[#FC9905]', 'scale-110', 'active-highlight');
        el.classList.remove('bg-yellow-300');
      } else {
        el.classList.remove('bg-[#110195]', 'text-white', 'ring-4', 'ring-[#FC9905]', 'scale-110', 'active-highlight');
        el.classList.add('bg-yellow-300');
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
        (matches[0] as HTMLElement)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        setMatchStats({ current: 0, total: 0 });
      }
    };
    const t = setTimeout(updateStats, 80);
    return () => clearTimeout(t);
  }, [searchQuery, statusFilter, assessmentFilter, interviewFilter, followups.length]);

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
    (matches[currentIndex] as HTMLElement)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setMatchStats({ current: currentIndex + 1, total: matches.length });
  };

  // ============================================================
  // RESET FILTERS
  // ============================================================
  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setAssessmentFilter('all');
    setInterviewFilter('all');
  };

  // ============================================================
  // DOWNLOAD PDF
  // ============================================================
  const handleDownloadPDF = async () => {
    if (!filteredFollowups || filteredFollowups.length === 0) {
      alert("No data to export.");
      return;
    }
    try {
      const doc = new jsPDF('landscape', 'mm', 'a4');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 1, 149);
      doc.text("Oversea Staffing Solutions", 14, 16);

      doc.setFontSize(13);
      doc.text(`Organization Follow-up (${filteredFollowups.length})`, 14, 26);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(`Exported on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 14, 31);

      const head = [['Status', 'Organization', 'Applicant', 'Username', 'Assessments', 'Interviews']];
      const body = filteredFollowups.map(f => [
        (f.status || '').toUpperCase(),
        f.organization_name || '-',
        f.person_name || '-',
        f.user_name || '-',
        `${f.assessments_count} (${f.assessments_done} done)`,
        `${f.interviews_count} (${f.interviews_upcoming} upcoming)`,
      ]);

      autoTable(doc, {
        startY: 36,
        head, body,
        theme: 'grid',
        headStyles: { fillColor: [17, 1, 149], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 10, right: 10 },
      });

      const dateStr = new Date().toISOString().slice(0, 10);
      doc.save(`followups_${dateStr}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Error generating PDF.');
    }
  };

  // ============================================================
  // LOCK PAGE
  // ============================================================
  const handleLockPage = () => {
    try {
      sessionStorage.removeItem('followup_pin_verified');
    } catch (e) {
      console.warn('Error clearing followup session:', e);
    }
    window.dispatchEvent(new CustomEvent('followup_lock'));
  };

  const isSettingsAuthenticated = (() => {
    try {
      return sessionStorage.getItem('followup_settings_authenticated') === 'true';
    } catch {
      return false;
    }
  })();

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] transition-colors duration-200 flex flex-col">
      {/* HERO SECTION */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-12 md:pt-16 pb-14 relative overflow-hidden shrink-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full"
          >
            {/* Back to Dashboard Button */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-8">
              {/* Main Hero Header - Left side */}
              <div className="lg:col-span-8 xl:col-span-9 order-1 lg:order-1">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div className="inline-flex items-center bg-white/80 dark:bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-xl shadow-sm border border-white/60">
                    <img
                      src="https://i.postimg.cc/xjL3Jnyp/profl-simple.png"
                      alt="Oversea Staffing Solutions"
                      className="h-14 md:h-18 w-auto object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>

                {/* Navigation Pills */}
                <div className="flex flex-wrap items-center gap-3 mb-6">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FC9905]/20 text-[#FC9905] uppercase tracking-wider backdrop-blur-sm border border-[#FC9905]/30">
                    <ClipboardList className="w-3.5 h-3.5" /> {t('Follow-ups', 'Follow-ups')}
                  </span>
                  <button
                    type="button"
                    onClick={handleLockPage}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-colors border border-red-500/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer shadow-xs"
                  >
                    <Lock className="w-3.5 h-3.5" /> {t('Verrouiller', 'Lock')}
                  </button>
                </div>

                <h1 className="text-3xl md:text-5xl font-display font-bold text-white leading-tight mb-4">
                  {t('Suivi des Organisations', 'Organization Follow-ups')}
                </h1>
                <p className="text-base md:text-lg text-white/90 font-light leading-relaxed max-w-3xl">
                  {t('Suivi des organisations contactées et gestion des candidatures.', 'Track contacted organizations and manage applications.')}
                </p>
              </div>

              {/* Tasks Card - Top Right Corner */}
              <div className="lg:col-span-4 xl:col-span-3 order-2 lg:order-2">
                <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md rounded-2xl border border-white/60 dark:border-gray-700/60 p-4 shadow-xl">
                  <div className="pb-3 border-b border-gray-100 dark:border-gray-800 mb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                          <CheckCircle2 className="w-4 h-4 text-[#FC9905]" />
                        </div>
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                          {t('Tâches', 'Tasks')}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-xs font-black bg-[#FC9905]/20 text-[#FC9905] border border-[#FC9905]/30">
                          {tasks.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAllTasksModalOpen(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#110195] hover:bg-[#0d017a] text-white text-[10px] font-bold transition-colors cursor-pointer shadow-xs"
                          title={t('Voir toutes les tâches', 'View all tasks')}
                        >
                          <span>{t('Voir tout', 'View all')}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Ratio tasks of the day - ALWAYS VISIBLE */}
                    <div className="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-800/80 flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            todayStats.total === 0
                              ? 'bg-gray-300 dark:bg-gray-600'
                              : todayStats.completed === todayStats.total
                              ? 'bg-emerald-500'
                              : 'bg-[#FC9905]'
                          }`}
                          style={{
                            width: `${todayStats.total > 0 ? (todayStats.completed / todayStats.total) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {todayStats.completed}/{todayStats.total} {t('aujourd\'hui', 'today')}
                      </span>
                    </div>
                  </div>

                  {/* Tasks scrollable list */}
                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                    {tasks.length === 0 ? (
                      <div className="py-8 text-center text-xs text-gray-400">
                        <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-500 opacity-60" />
                        <p>{t('Aucune tâche à venir', 'No upcoming tasks')}</p>
                      </div>
                    ) : (
                      tasks.map((task) => (
                        <div
                          key={task.id}
                          className="p-2.5 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 hover:bg-gray-100/70 dark:hover:bg-gray-800/80 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                task.type === 'interview'
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                  : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                              }`}
                            >
                              {task.type}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-gray-400 font-mono">
                                {formatLocalDate(task.date)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenTaskDetails({ followup_id: task.followup_id, type: task.type });
                                }}
                                className="p-1 rounded-md text-gray-400 hover:text-[#110195] dark:hover:text-[#FC9905] hover:bg-white/50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
                                title={t('Voir les détails', 'View follow-up details')}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="font-bold truncate text-xs text-gray-900 dark:text-white">
                            {task.organization_name}
                          </div>
                          {task.person_name && (
                            <div className="text-[10px] text-gray-600 dark:text-gray-300 truncate">
                              {task.person_name}
                            </div>
                          )}
                          {task.time && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono mt-0.5">
                              {task.time}
                            </div>
                          )}

                          {/* Quick action buttons */}
                          <div className="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-gray-200/60 dark:border-gray-700/60">
                            <button
                              type="button"
                              onClick={(e) => handleQuickStatusChange(e, task, 'not_completed')}
                              className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-md bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-[9px] font-bold transition-colors cursor-pointer active:scale-95"
                              title={t('Marquer non complété', 'Mark as Not Completed')}
                            >
                              <CircleX className="w-3 h-3 shrink-0" />
                              <span className="truncate">{t('Non complété', 'Not Completed')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleQuickStatusChange(e, task, 'done')}
                              className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-md bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold transition-colors cursor-pointer active:scale-95"
                              title={t('Marquer complété', 'Mark as Completed')}
                            >
                              <CircleCheck className="w-3 h-3 shrink-0" />
                              <span className="truncate">{t('Complété', 'Completed')}</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full">
              <FollowupStats
                total={stats.total}
                inProgress={stats.inProgress}
                completed={stats.completed}
                rejected={stats.rejected}
                upcomingToday={stats.upcomingToday}
                interviewsToday={stats.interviewsToday}
                assessmentsToday={stats.assessmentsToday}
                notQualifiedCount={stats.notQualifiedCount}
                avgScore={stats.avgScore}
                onFilter={setStatusFilter}
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <FollowupSearchBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          assessmentFilter={assessmentFilter}
          setAssessmentFilter={setAssessmentFilter}
          interviewFilter={interviewFilter}
          setInterviewFilter={setInterviewFilter}
          onAdd={() => {
            if (isSettingsAuthenticated) {
              setIsAddingFollowup(true);
            } else {
              alert(t('Veuillez vous connecter aux paramètres pour ajouter un follow-up.', 'Please log in to settings to add a follow-up.'));
            }
          }}
          onDownload={handleDownloadPDF}
          onReset={handleResetFilters}
          matchStats={matchStats}
          navigateMatch={navigateMatch}
          showAddButton={isSettingsAuthenticated}
        />

        {error && (
          <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl border border-red-100 dark:border-red-900/50">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-12 h-12 animate-spin text-[#FC9905] mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Loading follow-ups...</p>
          </div>
        ) : (
          <FollowupTable
            followups={filteredFollowups}
            searchQuery={searchQuery}
            onView={setViewingFollowup}
            onEdit={handleEditFollowup}
            onDeleteClick={handleDeleteClick}
            isPrincipal={isPrincipal}
            isAuthVerified={isAuthVerified}
          />
        )}
      </main>

      {/* MODALS */}
      {viewingFollowup && (
        <FollowupDetailsModal
          followup={viewingFollowup}
          onClose={() => {
            setViewingFollowup(null);
            fetchData();
            fetchTasks();
          }}
        />
      )}

      {isAddingFollowup && (
        <AddFollowupModal
          currentAdminEmail={adminEmail}
          onClose={() => setIsAddingFollowup(false)}
          onSuccess={() => { setIsAddingFollowup(false); fetchData(); fetchTasks(); }}
        />
      )}

      {/* Edit Followup Modal */}
      {editingFollowup && (
        <AddFollowupModal
          initialData={editingFollowup}
          currentAdminEmail={adminEmail}
          onClose={() => setEditingFollowup(null)}
          onSuccess={() => {
            setEditingFollowup(null);
            fetchData();
            fetchTasks();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#111827] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-200 dark:border-gray-800">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  {deleteConfirm.action === 'direct' && 'Delete this follow-up?'}
                  {deleteConfirm.action === 'request' && 'Request deletion?'}
                  {deleteConfirm.action === 'approve' && 'Approve deletion?'}
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  <strong>{deleteConfirm.followup.organization_name}</strong>
                  {deleteConfirm.action === 'request' && (
                    <>
                      <br />
                      <span className="text-amber-600">A principal admin must approve this request.</span>
                    </>
                  )}
                  {deleteConfirm.action === 'approve' && (
                    <>
                      <br />
                      <span>Requested by: <strong>{deleteConfirm.followup.delete_requested_by || 'Unknown'}</strong></span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <Trash2 className="w-3.5 h-3.5" />
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Assessment Modal */}
      {quickEditTask && quickEditTask.type === 'assessment' && (
        <AddAssessmentModal
          followupId={quickEditTask.followup_id}
          organizationName={quickEditTask.organization_name}
          initialAssessment={{
            ...(quickEditTask.fullObject as Assessment),
            assessment_status: quickEditTask.targetStatus,
          }}
          currentAdminEmail={adminEmail}
          onClose={() => setQuickEditTask(null)}
          onSuccess={() => {
            setQuickEditTask(null);
            fetchTasks();
            fetchData();
          }}
        />
      )}

      {/* Quick Edit Interview Modal */}
      {quickEditTask && quickEditTask.type === 'interview' && (
        <AddInterviewModal
          followupId={quickEditTask.followup_id}
          organizationName={quickEditTask.organization_name}
          initialInterview={{
            ...(quickEditTask.fullObject as Interview),
            interview_status: quickEditTask.targetStatus,
          }}
          currentAdminEmail={adminEmail}
          onClose={() => setQuickEditTask(null)}
          onSuccess={() => {
            setQuickEditTask(null);
            fetchTasks();
            fetchData();
          }}
        />
      )}

      {/* All Tasks Modal */}
      {isAllTasksModalOpen && (
        <AllTasksModal
          onClose={() => setIsAllTasksModalOpen(false)}
          onRefresh={() => {
            fetchData();
            fetchTasks();
          }}
        />
      )}

      {/* Overdue Tasks Popup */}
      {showOverduePopup && (
        <OverdueTasksPopup
          currentAdminEmail={adminEmail}
          onClose={() => setShowOverduePopup(false)}
          onRefresh={() => {
            fetchData();
            fetchTasks();
          }}
        />
      )}

      {/* Pending Alerts Popup */}
      <PendingAlertsPopup
        items={pendingItems}
        isOpen={showPopup}
        onClose={handleClose}
        onRefresh={() => {
          fetchData();
          refreshAlerts();
        }}
      />
    </div>
  );
}
