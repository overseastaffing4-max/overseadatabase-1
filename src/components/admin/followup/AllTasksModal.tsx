// src/components/admin/followup/AllTasksModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Calendar, CheckCircle2, Clock, Loader2, ClipboardList,
  Video, CircleCheck, CircleX, Building2, UserRound, Eye,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import type { Assessment, Interview } from '../../../services/followupService';
import { formatLocalDate, todayLocal } from '../../../utils/dateUtils';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface AllTasksModalProps {
  onClose: () => void;
  onRefresh?: () => void;
}

interface TaskItem {
  id: string;
  type: 'assessment' | 'interview';
  organization_name: string;
  user_name: string | null;
  scheduled_date: string;
  scheduled_time: string | null;
  status: 'upcoming' | 'not_completed' | 'done' | 'completed';
  followup_id: string;
  fullObject: Assessment | Interview;
}

export function AllTasksModal({ onClose, onRefresh }: AllTasksModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'daily' | 'general'>('daily');

  // Édition
  const [viewingItem, setViewingItem] = useState<{
    type: 'assessment' | 'interview';
    item: Assessment | Interview;
    followup_id: string;
  } | null>(null);

  const today = todayLocal();

  // ============================================================
  // CHARGEMENT
  // ============================================================
  const fetchTasks = async () => {
    setLoading(true);
    try {
      const [assessmentsRes, interviewsRes] = await Promise.all([
        supabase
          .from('organization_assessments')
          .select(`
            *,
            organization_followups (organization_name, user_name)
          `)
          .order('assessment_deadline', { ascending: true, nullsFirst: false }),
        supabase
          .from('organization_interviews')
          .select(`
            *,
            organization_followups (organization_name, user_name)
          `)
          .order('interview_date', { ascending: true }),
      ]);

      const allTasks: TaskItem[] = [];

      (assessmentsRes.data || []).forEach((a: any) => {
        const date = a.assessment_deadline || a.assessment_date;
        if (!date) return;
        allTasks.push({
          id: a.id,
          type: 'assessment',
          organization_name: a.organization_followups?.organization_name || 'N/A',
          user_name: a.organization_followups?.user_name || null,
          scheduled_date: date,
          scheduled_time: null,
          status: a.assessment_status,
          followup_id: a.followup_id,
          fullObject: a as Assessment,
        });
      });

      (interviewsRes.data || []).forEach((i: any) => {
        if (!i.interview_date) return;
        allTasks.push({
          id: i.id,
          type: 'interview',
          organization_name: i.organization_followups?.organization_name || 'N/A',
          user_name: i.organization_followups?.user_name || null,
          scheduled_date: i.interview_date,
          scheduled_time: i.interview_time,
          status: i.interview_status,
          followup_id: i.followup_id,
          fullObject: i as Interview,
        });
      });

      // Tri par date
      allTasks.sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime());
      setTasks(allTasks);
    } catch (err) {
      console.warn('Erreur chargement tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !viewingItem) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, viewingItem]);

  // ============================================================
  // FILTRAGE SELON L'ONGLET ACTIF
  // ============================================================
  const filteredTasks = useMemo(() => {
    if (activeTab === 'daily') {
      return tasks.filter(t => t.scheduled_date === today);
    }
    return tasks.filter(t => t.scheduled_date !== today);
  }, [tasks, activeTab, today]);

  // ============================================================
  // SÉPARATION COMPLETED / NOT COMPLETED
  // ============================================================
  const completedTasks = useMemo(
    () => filteredTasks.filter(t => t.status === 'done' || t.status === 'completed'),
    [filteredTasks]
  );

  const notCompletedTasks = useMemo(
    () => filteredTasks.filter(t => t.status !== 'done' && t.status !== 'completed'),
    [filteredTasks]
  );

  // ============================================================
  // HANDLERS
  // ============================================================
  const handleOpenItem = (task: TaskItem) => {
    setViewingItem({
      type: task.type,
      item: task.fullObject,
      followup_id: task.followup_id,
    });
  };

  // ============================================================
  // RENDER TASK CARD
  // ============================================================
  const renderTaskCard = (task: TaskItem, isCompleted: boolean) => {
    return (
      <div
        key={`${task.type}-${task.id}`}
        className={`p-3 rounded-xl border transition-colors ${
          isCompleted
            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
            : 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800'
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5">
            {task.type === 'assessment' ? (
              <ClipboardList className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            ) : (
              <Video className="w-3.5 h-3.5 text-[#FC9905] shrink-0" />
            )}
            <span className="text-[10px] font-bold uppercase text-gray-600 dark:text-gray-300">
              {task.type === 'assessment' ? 'Assessment' : 'Interview'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleOpenItem(task)}
            className="p-1 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
            title="View / Edit"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white truncate">
            <Building2 className="w-3 h-3 text-[#FC9905] shrink-0" />
            <span className="truncate">{task.organization_name}</span>
          </div>

          {task.user_name && (
            <div className="flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-gray-400 truncate">
              <UserRound className="w-3 h-3 shrink-0" />
              <span className="truncate">{task.user_name}</span>
            </div>
          )}

          <div className={`flex items-center gap-1.5 text-[11px] font-medium ${
            isCompleted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
          }`}>
            <Calendar className="w-3 h-3 shrink-0" />
            <span>
              {formatLocalDate(task.scheduled_date)}
              {task.scheduled_time ? ` at ${task.scheduled_time.slice(0, 5)}` : ''}
            </span>
          </div>

          {/* Badge statut */}
          <div className="pt-1">
            {task.status === 'done' || task.status === 'completed' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CircleCheck className="w-3 h-3" />
                Completed
              </span>
            ) : task.status === 'not_completed' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300">
                <CircleX className="w-3 h-3" />
                Not Completed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300">
                <Clock className="w-3 h-3" />
                Upcoming
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================
  // RENDER
  // ============================================================
  return createPortal(
    <>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 overflow-hidden">
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />

        <div
          className="relative w-full max-w-5xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col z-10 overflow-hidden my-auto"
          style={{ maxHeight: '92vh' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* HEADER */}
          <div className="shrink-0 bg-white dark:bg-[#111827] border-b border-[#110195]/15 dark:border-gray-800">
            <div className="relative">
              <img
                src="/header.png"
                alt="Header"
                draggable={false}
                className="block w-full h-[85px] object-contain bg-white dark:bg-[#111827]"
              />
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 right-3 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-[#110195] hover:bg-[#110195] hover:text-white transition-all shadow-sm cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 bg-[#110195]/[0.04] dark:bg-gray-800/40 border-t border-[#FC9905]/20 flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#FC9905]" />
                  <h2 className="text-lg font-bold text-[#110195] dark:text-white">
                    All Tasks
                  </h2>
                </div>
                <p className="text-xs text-gray-500 ml-7">
                  {completedTasks.length + notCompletedTasks.length} task(s) • {completedTasks.length} completed • {notCompletedTasks.length} not completed
                </p>
              </div>

              {/* ✅ TOGGLE Daily / General */}
              <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setActiveTab('daily')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'daily'
                      ? 'bg-[#FC9905] text-white shadow-md'
                      : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                   Daily Tasks
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'general'
                      ? 'bg-[#110195] text-white shadow-md'
                      : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                   General Tasks
                </button>
              </div>
            </div>
          </div>

          {/* CONTENU : 2 sections avec barre verticale */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-8 h-8 text-[#FC9905] animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                {/* ================================================
                    COLONNE GAUCHE : COMPLETED
                ================================================ */}
                <div className="space-y-3 md:pr-6 md:border-r-2 md:border-green-400 dark:md:border-green-600">
                  <div className="flex items-center gap-2 pb-2 border-b-2 border-green-400 dark:border-green-600">
                    <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-950/50 flex items-center justify-center">
                      <CircleCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-green-700 dark:text-green-400">
                        Completed Tasks
                      </h3>
                      <p className="text-[10px] text-gray-500">
                        {completedTasks.length} task{completedTasks.length > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  {completedTasks.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                      <CircleCheck className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                      No completed tasks
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {completedTasks.map(t => renderTaskCard(t, true))}
                    </div>
                  )}
                </div>

                {/* ================================================
                    COLONNE DROITE : NOT COMPLETED
                ================================================ */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b-2 border-amber-400 dark:border-amber-600">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-amber-700 dark:text-amber-400">
                        Not Completed Tasks
                      </h3>
                      <p className="text-[10px] text-gray-500">
                        {notCompletedTasks.length} task{notCompletedTasks.length > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  {notCompletedTasks.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                      <Clock className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                      No pending tasks
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {notCompletedTasks.map(t => renderTaskCard(t, false))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* FOOTER */}
          <div className="shrink-0 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 px-6 py-3 flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#110195] hover:bg-[#0d017a] text-white font-bold text-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* MODALES D'ÉDITION */}
      {viewingItem && viewingItem.type === 'assessment' && (
        <AddAssessmentModal
          followupId={viewingItem.followup_id}
          initialAssessment={viewingItem.item as Assessment}
          onClose={() => setViewingItem(null)}
          onSuccess={() => {
            setViewingItem(null);
            fetchTasks();
            onRefresh?.();
          }}
        />
      )}

      {viewingItem && viewingItem.type === 'interview' && (
        <AddInterviewModal
          followupId={viewingItem.followup_id}
          initialInterview={viewingItem.item as Interview}
          onClose={() => setViewingItem(null)}
          onSuccess={() => {
            setViewingItem(null);
            fetchTasks();
            onRefresh?.();
          }}
        />
      )}
    </>,
    document.body
  );
}
