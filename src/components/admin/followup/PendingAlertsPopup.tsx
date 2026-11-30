// src/components/admin/followup/PendingAlertsPopup.tsx
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X, CheckCircle2, Calendar, ExternalLink, Eye, Loader2 } from 'lucide-react';
import { AlertItem, followupService, type Assessment, type Interview } from '../../../services/followupService';
import { formatLocalDate } from '../../../utils/dateUtils';
import { MarkAsDoneModal } from './MarkAsDoneModal';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface PendingAlertsPopupProps {
  items: AlertItem[];
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export function PendingAlertsPopup({ items, isOpen, onClose, onRefresh }: PendingAlertsPopupProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [markingItem, setMarkingItem] = useState<AlertItem | null>(null);

  const [viewingItem, setViewingItem] = useState<{
    type: 'assessment' | 'interview';
    item: Assessment | Interview;
    followup_id: string;
  } | null>(null);
  const [loadingView, setLoadingView] = useState<string | null>(null);

  const handleViewItem = async (alertItem: AlertItem) => {
    setLoadingView(alertItem.id);
    try {
      if (alertItem.type === 'assessment') {
        const assessments = await followupService.getAssessments(alertItem.followup_id);
        const target = assessments.find(a => a.id === alertItem.id);
        if (target) {
          setViewingItem({
            type: 'assessment',
            item: target,
            followup_id: alertItem.followup_id,
          });
        } else {
          alert('Assessment not found.');
        }
      } else {
        const interviews = await followupService.getInterviews(alertItem.followup_id);
        const target = interviews.find(i => i.id === alertItem.id);
        if (target) {
          setViewingItem({
            type: 'interview',
            item: target,
            followup_id: alertItem.followup_id,
          });
        } else {
          alert('Interview not found.');
        }
      }
    } catch (err) {
      console.error('Error loading item:', err);
      alert('Error loading details.');
    } finally {
      setLoadingView(null);
    }
  };

  if (!isOpen || items.length === 0) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
        
        <div className="relative w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 z-10 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Calculer si y a une interview */}
          {(() => {
            const hasInterview = items.some((i) => i.type === 'interview');

            const title = hasInterview
              ? '🔔 Upcoming Interview'
              : '🔔 Daily Reminders';

            const subtitle = hasInterview
              ? 'An interview starts in less than 10 minutes'
              : 'Assessments scheduled today';

            const gradientClass = hasInterview
              ? 'from-rose-600 via-red-500 to-orange-500' // Urgent red
              : 'from-[#110195] to-[#FC9905]'; // Normal blue-orange

            return (
              <div className={`bg-gradient-to-r ${gradientClass} p-5 text-white flex items-center justify-between`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center ${hasInterview ? 'animate-pulse' : ''}`}>
                    <Bell className={`w-5 h-5 text-white ${hasInterview ? 'animate-bounce' : 'animate-pulse'}`} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">
                      {title} ({items.length})
                    </h3>
                    <p className="text-xs text-white/80">{subtitle}</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            );
          })()}

          <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
            {items.map((item) => (
              <div key={item.id} className="p-4 rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      item.type === 'assessment'
                        ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400'
                        : 'bg-rose-500/20 text-rose-600 dark:text-rose-400 animate-pulse'
                    }`}>
                      {item.type === 'interview' ? '🎤 UPCOMING INTERVIEW' : '📝 ASSESSMENT'}
                    </span>
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {formatLocalDate(item.scheduled_date)} {item.scheduled_time ? `at ${item.scheduled_time}` : ''}
                    </span>
                  </div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-base">{item.organization_name}</h4>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Applicant: {item.person_name}</p>
                  {item.type === 'interview' && item.scheduled_time && (
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
                      ⏰ Starts in less than 10 minutes ({item.scheduled_time})
                    </p>
                  )}
                  {item.link && (
                    <a href={item.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 underline mt-1.5">
                      <ExternalLink className="w-3 h-3" /> Open link
                    </a>
                  )}
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  {/* View Button */}
                  <button
                    type="button"
                    onClick={() => handleViewItem(item)}
                    disabled={loadingView === item.id}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                    title="View details"
                  >
                    {loadingView === item.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                    <span>View</span>
                  </button>

                  {/* Mark as done button */}
                  <button
                    type="button"
                    onClick={() => setMarkingItem(item)}
                    className="shrink-0 flex items-center gap-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Mark done
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl font-medium text-gray-700 dark:text-gray-300 bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 cursor-pointer text-sm"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {markingItem && (
        <MarkAsDoneModal
          item={markingItem}
          onClose={() => setMarkingItem(null)}
          onSuccess={() => {
            setMarkingItem(null);
            onRefresh();
          }}
        />
      )}

      {viewingItem && viewingItem.type === 'assessment' && (
        <AddAssessmentModal
          followupId={viewingItem.followup_id}
          initialAssessment={viewingItem.item as Assessment}
          onClose={() => setViewingItem(null)}
          onSuccess={() => {
            setViewingItem(null);
            onRefresh();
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
            onRefresh();
          }}
        />
      )}
    </>,
    document.body
  );
}

export default PendingAlertsPopup;
