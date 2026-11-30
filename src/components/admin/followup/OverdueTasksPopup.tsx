import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, X, CheckCircle2, XCircle,
  Building2, UserRound, Calendar, ClipboardList, Video, Loader2,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import type { Assessment, Interview } from '../../../services/followupService';
import { formatLocalDate, todayLocal } from '../../../utils/dateUtils';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface OverdueTask {
  id: string;
  type: 'assessment' | 'interview';
  organization_name: string;
  user_name: string | null;
  scheduled_date: string;
  followup_id: string;
  fullObject: Assessment | Interview;
}

interface OverdueTasksPopupProps {
  currentAdminEmail?: string;
  onClose: () => void;
  onRefresh?: () => void;
}

export function OverdueTasksPopup({ currentAdminEmail, onClose, onRefresh }: OverdueTasksPopupProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [tasks, setTasks] = useState<OverdueTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingItem, setEditingItem] = useState<{
    type: 'assessment' | 'interview';
    item: Assessment | Interview;
    followup_id: string;
    preselectedStatus: 'done' | 'not_completed';
  } | null>(null);

  const today = todayLocal();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [assRes, intRes] = await Promise.all([
          supabase
            .from('organization_assessments')
            .select(`*, organization_followups (organization_name, user_name)`)
            .eq('assessment_status', 'upcoming')
            .lt('assessment_date', today)
            .order('assessment_date', { ascending: true }),
          supabase
            .from('organization_interviews')
            .select(`*, organization_followups (organization_name, user_name)`)
            .eq('interview_status', 'upcoming')
            .lt('interview_date', today)
            .order('interview_date', { ascending: true }),
        ]);

        const all: OverdueTask[] = [];
        (assRes.data || []).forEach((a: any) => {
          const date = a.assessment_deadline || a.assessment_date;
          if (!date || date >= today) return;
          all.push({
            id: a.id,
            type: 'assessment',
            organization_name: a.organization_followups?.organization_name || 'N/A',
            user_name: a.organization_followups?.user_name || null,
            scheduled_date: date,
            followup_id: a.followup_id,
            fullObject: a as Assessment,
          });
        });
        (intRes.data || []).forEach((i: any) => {
          if (!i.interview_date || i.interview_date >= today) return;
          all.push({
            id: i.id,
            type: 'interview',
            organization_name: i.organization_followups?.organization_name || 'N/A',
            user_name: i.organization_followups?.user_name || null,
            scheduled_date: i.interview_date,
            followup_id: i.followup_id,
            fullObject: i as Interview,
          });
        });

        setTasks(all);
      } catch (err) {
        console.warn('Erreur chargement overdue:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [today]);

  useEffect(() => {
    if (!loading && tasks.length === 0) onClose();
  }, [loading, tasks.length, onClose]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editingItem) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, editingItem]);

  const handleSelectStatus = (task: OverdueTask, status: 'done' | 'not_completed') => {
    setEditingItem({
      type: task.type,
      item: task.fullObject,
      followup_id: task.followup_id,
      preselectedStatus: status,
    });
  };

  const handleAfterEdit = () => {
    const itemId = editingItem?.item.id;
    setEditingItem(null);
    if (itemId) setTasks(prev => prev.filter(t => t.id !== itemId));
    onRefresh?.();
  };

  if (!loading && tasks.length === 0) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <div className="relative w-full max-w-3xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col overflow-hidden">
          <div className="shrink-0 bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 p-5 text-white flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center animate-pulse">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold">
                {t('Tâches en retard', 'Overdue Tasks')} ({tasks.length})
              </h2>
              <p className="text-xs text-white/80">
                {t('Ces tâches devaient être complétées avant aujourd\'hui', 'These tasks should have been completed before today')}
              </p>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={`${task.type}-${task.id}`}
                  className="p-4 rounded-xl border-2 border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20"
                >
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500 flex items-center justify-center shrink-0 text-white">
                      {task.type === 'assessment' ? <ClipboardList className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 mb-0.5">
                        {task.type === 'assessment' ? 'Assessment' : 'Interview'}
                      </div>
                      <div className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#FC9905] shrink-0" />
                        <span className="truncate">{task.organization_name}</span>
                      </div>
                      {task.user_name && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mt-0.5">
                          <UserRound className="w-3 h-3 shrink-0" />
                          <span className="truncate">{task.user_name}</span>
                        </div>
                      )}
                      <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5 mt-1 font-semibold">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        {t('Devait être fait le', 'Was due on')} {formatLocalDate(task.scheduled_date)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(task, 'done')}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {t('Complété', 'Completed')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(task, 'not_completed')}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      {t('Non complété', 'Not Completed')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="shrink-0 border-t border-gray-200 dark:border-gray-800 px-5 py-3 bg-gray-50 dark:bg-gray-900/50 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer"
            >
              {t('Fermer', 'Close')}
            </button>
          </div>
        </div>
      </div>

      {editingItem && editingItem.type === 'assessment' && (
        <AddAssessmentModal
          followupId={editingItem.followup_id}
          currentAdminEmail={currentAdminEmail}
          initialAssessment={{
            ...(editingItem.item as Assessment),
            assessment_status: editingItem.preselectedStatus === 'done' ? 'done' : 'not_completed',
          }}
          onClose={() => setEditingItem(null)}
          onSuccess={handleAfterEdit}
        />
      )}

      {editingItem && editingItem.type === 'interview' && (
        <AddInterviewModal
          followupId={editingItem.followup_id}
          currentAdminEmail={currentAdminEmail}
          initialInterview={{
            ...(editingItem.item as Interview),
            interview_status: editingItem.preselectedStatus === 'done' ? 'done' : 'not_completed',
          }}
          onClose={() => setEditingItem(null)}
          onSuccess={handleAfterEdit}
        />
      )}
    </>,
    document.body
  );
}
