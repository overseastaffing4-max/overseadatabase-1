// src/components/admin/followup/FollowupItemsDetailsModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ClipboardList,
  Video,
  Mail,
  Building2,
  User,
  Calendar,
  Clock,
  ExternalLink,
  Award,
  Bell,
  BellOff,
  Loader2,
  CheckCircle2,
  Clock3,
  XCircle,
  AtSign,
  Pencil,
  Phone,
} from 'lucide-react';
import {
  followupService,
  FollowupWithStats,
  Assessment,
  Interview,
  Email,
} from '../../../services/followupService';
import { formatLocalDate } from '../../../utils/dateUtils';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import { AddEmailModal } from './AddEmailModal';

interface FollowupItemsDetailsModalProps {
  followup: FollowupWithStats;
  initialTab?: 'assessments' | 'interviews' | 'emails';
  onClose: () => void;
  onEditAssessment?: (assessment: Assessment) => void;
  onEditInterview?: (interview: Interview) => void;
  onEditEmail?: (email: Email) => void;
}

export function FollowupItemsDetailsModal({
  followup,
  initialTab = 'assessments',
  onClose,
  onEditAssessment,
  onEditInterview,
  onEditEmail,
}: FollowupItemsDetailsModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [activeTab, setActiveTab] = useState<'assessments' | 'interviews' | 'emails'>(initialTab);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [emails, setEmails] = useState<Email[]>([]);
  const [loading, setLoading] = useState(true);

  // States for inline editing modals
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);
  const [editingInterview, setEditingInterview] = useState<Interview | null>(null);
  const [editingEmail, setEditingEmail] = useState<Email | null>(null);

  const currentAdminEmail = (() => {
    try {
      const raw =
        sessionStorage.getItem('followup_settings_session') ||
        sessionStorage.getItem('super_admin_session') ||
        sessionStorage.getItem('project_session');
      if (!raw) return '';
      const parsed = JSON.parse(raw);
      return parsed.nameUser || parsed.email || '';
    } catch {
      return '';
    }
  })();

  const loadItems = async () => {
    setLoading(true);
    try {
      const [assList, intList, emList] = await Promise.all([
        followupService.getAssessments(followup.id),
        followupService.getInterviews(followup.id),
        followupService.getEmails(followup.id),
      ]);
      setAssessments(assList || []);
      setInterviews(intList || []);
      setEmails(emList || []);
    } catch (err) {
      console.error('Erreur chargement détails items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [followup.id]);

  const renderStatusBadge = (status: 'upcoming' | 'done' | 'not_completed') => {
    switch (status) {
      case 'done':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Completed
          </span>
        );
      case 'not_completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
            <XCircle className="w-3.5 h-3.5" />
            Not Completed
          </span>
        );
      case 'upcoming':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
            <Clock3 className="w-3.5 h-3.5" />
            Pending
          </span>
        );
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl max-w-2xl w-full shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-[#110195] via-[#1a08b5] to-[#FC9905] text-white relative">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#FC9905]" />
                <h2 className="text-xl font-bold truncate tracking-wide">
                  {followup.organization_name}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-white/80">
                {followup.person_name && (
                  <span className="flex items-center gap-1">
                    <User className="w-3.5 h-3.5" />
                    {followup.person_name}
                  </span>
                )}
                {followup.user_name && (
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-white">
                    Agent: {followup.user_name}
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab buttons */}
          <div className="flex items-center gap-2 mt-5">
            <button
              type="button"
              onClick={() => setActiveTab('assessments')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'assessments'
                  ? 'bg-white text-[#110195] shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Assessments</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                activeTab === 'assessments'
                  ? 'bg-[#110195]/10 text-[#110195]'
                  : 'bg-white/20 text-white'
              }`}>
                {assessments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('interviews')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'interviews'
                  ? 'bg-white text-[#110195] shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>Interviews</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                activeTab === 'interviews'
                  ? 'bg-[#110195]/10 text-[#110195]'
                  : 'bg-white/20 text-white'
              }`}>
                {interviews.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('emails')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'emails'
                  ? 'bg-white text-[#110195] shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>Emails</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                activeTab === 'emails'
                  ? 'bg-[#110195]/10 text-[#110195]'
                  : 'bg-white/20 text-white'
              }`}>
                {emails.length}
              </span>
            </button>
          </div>
        </div>

        {/* Content list */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
              <p className="text-sm">Loading data...</p>
            </div>
          ) : activeTab === 'assessments' ? (
            assessments.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl">
                <ClipboardList className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                  No assessments recorded
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  This organization has no evaluations assigned yet.
                </p>
              </div>
            ) : (
              assessments.map((a, index) => (
                <div
                  key={a.id || index}
                  onClick={() => onEditAssessment?.(a)}
                  className={`p-4 rounded-2xl border bg-white dark:bg-gray-800/80 border-gray-200 dark:border-gray-700 shadow-sm transition-all ${
                    onEditAssessment ? 'hover:border-[#FC9905] cursor-pointer' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 flex items-center justify-center text-xs font-bold">
                        #{index + 1}
                      </span>
                      {renderStatusBadge(a.assessment_status)}
                    </div>
                    <div className="flex items-center gap-1">
                      {a.alert_enabled ? (
                        <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full font-medium">
                          <Bell className="w-3 h-3" /> Alert active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[11px] text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                          <BellOff className="w-3 h-3" /> No alert
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingAssessment(a);
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700/60">
                    {a.assessment_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>Date: <strong>{formatLocalDate(a.assessment_date)}</strong></span>
                      </div>
                    )}
                    {a.assessment_deadline && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
                        <span>Deadline: <strong className="text-[#FC9905]">{formatLocalDate(a.assessment_deadline)}</strong></span>
                      </div>
                    )}
                    {a.assessment_score !== null && a.assessment_score !== undefined && (
                      <div className="flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-blue-500" />
                        <span>Score: <strong>{a.assessment_score}</strong></span>
                      </div>
                    )}
                    {a.assessment_link && (
                      <div className="sm:col-span-2">
                        <a
                          href={a.assessment_link.startsWith('http') ? a.assessment_link : `https://${a.assessment_link}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[#110195] dark:text-[#FC9905] font-semibold hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Test link</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {a.assessment_comment && (
                    <div className="mt-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/40 text-xs text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-800">
                      <span className="font-bold block text-gray-500 mb-0.5">Comment:</span>
                      {a.assessment_comment}
                    </div>
                  )}
                </div>
              ))
            )
          ) : activeTab === 'interviews' ? (
            interviews.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl">
                <Video className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                  No interviews recorded
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  This organization has no interviews scheduled yet.
                </p>
              </div>
            ) : (
              interviews.map((item, index) => (
                <div
                  key={item.id || index}
                  onClick={() => onEditInterview?.(item)}
                  className={`p-4 rounded-2xl border bg-white dark:bg-gray-800/80 border-gray-200 dark:border-gray-700 shadow-sm transition-all ${
                    onEditInterview ? 'hover:border-[#FC9905] cursor-pointer' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold">
                        #{index + 1}
                      </span>
                      {renderStatusBadge(item.interview_status)}
                    </div>
                    <div className="flex items-center gap-1">
                      {item.alert_enabled ? (
                        <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full font-medium">
                          <Bell className="w-3 h-3" /> Alert active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[11px] text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                          <BellOff className="w-3 h-3" /> No alert
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingInterview(item);
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700/60">
                    {item.interview_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>Date: <strong>{formatLocalDate(item.interview_date)}</strong></span>
                      </div>
                    )}
                    {item.interview_time && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
                        <span>Time: <strong className="text-[#FC9905]">{item.interview_time}</strong></span>
                      </div>
                    )}
                    {item.interview_score !== null && item.interview_score !== undefined && (
                      <div className="flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-blue-500" />
                        <span>Score: <strong>{item.interview_score}</strong></span>
                      </div>
                    )}
                    {item.has_link && item.interview_link && (
                      <div className="sm:col-span-2">
                        <a
                          href={item.interview_link.startsWith('http') ? item.interview_link : `https://${item.interview_link}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[#110195] dark:text-[#FC9905] font-semibold hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Video conference link: {item.interview_link}</span>
                        </a>
                      </div>
                    )}

                    {item.has_phone && item.interview_phone && (
                      <div className="sm:col-span-2 p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={`tel:${item.interview_phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Phone: {item.interview_phone}</span>
                          </a>
                          {item.phone_status && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.phone_status === 'call_completed'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : item.phone_status === 'didnt_call'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}>
                              {item.phone_status === 'call_completed' ? 'Call Completed' : item.phone_status === 'didnt_call' ? "Didn't Call" : 'Dismissed'}
                            </span>
                          )}
                        </div>
                        {item.phone_comment && (
                          <p className="text-[11px] text-gray-600 dark:text-gray-300 italic">
                            {item.phone_comment}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {item.interview_comment && (
                    <div className="mt-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/40 text-xs text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-800">
                      <span className="font-bold block text-gray-500 mb-0.5">Comment:</span>
                      {item.interview_comment}
                    </div>
                  )}
                </div>
              ))
            )
          ) : (
            emails.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl">
                <Mail className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                  No emails recorded
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  This organization has no emails recorded yet.
                </p>
              </div>
            ) : (
              emails.map((em, index) => (
                <div
                  key={em.id || index}
                  onClick={() => onEditEmail?.(em)}
                  className={`p-4 rounded-2xl border bg-white dark:bg-gray-800/80 border-gray-200 dark:border-gray-700 shadow-sm transition-all ${
                    onEditEmail ? 'hover:border-blue-500 cursor-pointer' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold">
                        #{index + 1}
                      </span>
                      <span className="font-bold text-sm text-blue-900 dark:text-blue-200">
                        {em.name || 'Unnamed Email'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingEmail(em);
                      }}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700/60">
                    {em.email_address && (
                      <div className="flex items-center gap-1.5">
                        <AtSign className="w-3.5 h-3.5 text-blue-500" />
                        <span>Email: <strong className="text-blue-600 dark:text-blue-400">{em.email_address}</strong></span>
                      </div>
                    )}
                    {em.email_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>Date: <strong>{formatLocalDate(em.email_date)}</strong></span>
                      </div>
                    )}
                    {em.username && (
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-gray-400" />
                        <span>Agent: <strong>{em.username}</strong></span>
                      </div>
                    )}
                  </div>

                  {em.content && (
                    <div className="mt-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-900/40 text-xs text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-800">
                      <span className="font-bold block text-gray-500 mb-0.5">Content:</span>
                      {em.content}
                    </div>
                  )}
                </div>
              ))
            )
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {editingAssessment && (
        <AddAssessmentModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialAssessment={editingAssessment}
          currentAdminEmail={currentAdminEmail}
          onClose={() => setEditingAssessment(null)}
          onSuccess={async () => {
            setEditingAssessment(null);
            await loadItems();
          }}
        />
      )}

      {editingInterview && (
        <AddInterviewModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialInterview={editingInterview}
          currentAdminEmail={currentAdminEmail}
          onClose={() => setEditingInterview(null)}
          onSuccess={async () => {
            setEditingInterview(null);
            await loadItems();
          }}
        />
      )}

      {editingEmail && (
        <AddEmailModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialEmail={editingEmail}
          currentAdminEmail={currentAdminEmail}
          onClose={() => setEditingEmail(null)}
          onSuccess={async () => {
            setEditingEmail(null);
            await loadItems();
          }}
        />
      )}
    </div>,
    document.body
  );
}

export default FollowupItemsDetailsModal;
