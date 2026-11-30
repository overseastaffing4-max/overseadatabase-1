// src/components/admin/followup/FollowupDetailsModal.tsx
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Printer, Building2, User, UserRound, Briefcase,
  ClipboardList, Video, Loader2, Plus, ExternalLink, Phone,
  Calendar, Clock, Star, Bell, FileText, ShieldCheck,
  Link as LinkIcon, Pencil, Trash2, Mail, AtSign, MessageSquare,
} from 'lucide-react';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';
import {
  followupService,
  FollowupWithStats,
  Assessment,
  Interview,
  Email,
} from '../../../services/followupService';
import { formatLocalDate, formatTimestampLocal } from '../../../utils/dateUtils';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import { AddEmailModal } from './AddEmailModal';

interface FollowupDetailsModalProps {
  followup: FollowupWithStats;
  onClose: () => void;
}

const BLUE = '#110195';
const ORANGE = '#FC9905';

// ============================================================
// SECTION HEADER
// ============================================================
const SectionHeader = ({
  icon, title, description, onAdd, addLabel,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onAdd?: () => void;
  addLabel?: string;
}) => (
  <div
    className="mb-5 flex items-center justify-between gap-3 border-b-2 pb-3"
    style={{ borderColor: BLUE }}
  >
    <div className="flex items-center gap-3">
      <div
        className="flex h-9 w-9 items-center justify-center rounded-md text-white shadow-sm"
        style={{ backgroundColor: BLUE }}
      >
        {icon}
      </div>
      <div>
        <h3
          className="font-serif text-xl font-bold uppercase tracking-tight"
          style={{ color: BLUE }}
        >
          {title}
        </h3>
        <p className="text-xs text-gray-500">{description}</p>
      </div>
    </div>
    {onAdd && (
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        style={{ backgroundColor: ORANGE }}
      >
        <Plus className="h-3.5 w-3.5" />
        <span>{addLabel || 'Add'}</span>
      </button>
    )}
  </div>
);

// ============================================================
// STATUS BADGE
// ============================================================
const StatusBadge = ({ status }: { status: string }) => {
  const config: Record<string, { label: string; style: React.CSSProperties }> = {
    pending: {
      label: '🟡 Pending',
      style: { borderColor: '#eab308', backgroundColor: '#fefce8', color: '#854d0e' },
    },
    in_progress: {
      label: '🔵 In Progress',
      style: { borderColor: '#3b82f6', backgroundColor: '#eff6ff', color: '#1d4ed8' },
    },
    completed: {
      label: '🟢 Completed',
      style: { borderColor: '#10b981', backgroundColor: '#ecfdf5', color: '#047857' },
    },
    rejected: {
      label: '🔴 Rejected',
      style: { borderColor: '#ef4444', backgroundColor: '#fef2f2', color: '#b91c1c' },
    },
    not_qualified: {
      label: '🔴 Not Qualified',
      style: { borderColor: '#ef4444', backgroundColor: '#fef2f2', color: '#b91c1c' },
    },
  };
  const c = config[status] || config.pending;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold uppercase tracking-wider"
      style={c.style}
    >
      {c.label}
    </span>
  );
};


// ============================================================
// ASSESSMENT CARD
// ============================================================
const AssessmentCard = ({
  assessment,
  onEdit,
  onDelete,
}: {
  assessment: Assessment;
  onEdit?: () => void;
  onDelete?: () => void;
  key?: React.Key;
}) => {
  const isDone = assessment.assessment_status === 'done';
  const isNotCompleted = assessment.assessment_status === 'not_completed';

  const badgeStyle = isDone
    ? { borderColor: '#10b981', backgroundColor: '#ecfdf5', color: '#047857', label: '🟢 Done' }
    : isNotCompleted
    ? { borderColor: '#f43f5e', backgroundColor: '#fff1f2', color: '#be123c', label: '🔴 Not Completed' }
    : { borderColor: '#eab308', backgroundColor: '#fefce8', color: '#854d0e', label: '🟡 Upcoming' };

  return (
    <div
      className="border bg-white p-4 rounded-xl shadow-xs"
      style={{
        borderColor: isDone ? '#10b98150' : isNotCompleted ? '#f43f5e50' : '#eab30850',
        backgroundColor: isDone ? '#ecfdf520' : isNotCompleted ? '#fff1f220' : '#fefce820',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
            style={{
              borderColor: badgeStyle.borderColor,
              backgroundColor: badgeStyle.backgroundColor,
              color: badgeStyle.color,
            }}
          >
            {badgeStyle.label}
          </span>

          {assessment.assessment_date && (
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              <Calendar className="h-3 w-3" />
              {formatLocalDate(assessment.assessment_date)}
            </span>
          )}
          {assessment.assessment_time && (
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              <Clock className="h-3 w-3" />
              {assessment.assessment_time}
            </span>
          )}
          {assessment.assessment_person && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-purple-700 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
              <User className="h-3 w-3" />
              {assessment.assessment_person}
            </span>
          )}
          {assessment.assessment_deadline && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-rose-600">
              <Clock className="h-3 w-3" />
              Deadline : {formatLocalDate(assessment.assessment_deadline)}
            </span>
          )}

          {assessment.assessment_score !== null && assessment.assessment_score !== undefined && (
            <span className="flex items-center gap-1 text-xs font-bold" style={{ color: ORANGE }}>
              <Star className="h-3 w-3 fill-current" />
              {assessment.assessment_score}/10
            </span>
          )}

          {assessment.alert_enabled && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-orange-600">
              <Bell className="h-3 w-3" />
              Alert ON
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 print:hidden">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
              title="Edit this assessment"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Delete this assessment"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {assessment.assessment_link && (
        <a
          href={assessment.assessment_link}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          {assessment.assessment_link}
        </a>
      )}

      {assessment.assessment_comment && (
        <p className="mt-2 whitespace-pre-wrap text-sm font-medium leading-relaxed text-gray-700">
          {assessment.assessment_comment}
        </p>
      )}
    </div>
  );
};

// ============================================================
// INTERVIEW CARD
// ============================================================
const InterviewCard = ({
  interview,
  onEdit,
  onDelete,
}: {
  interview: Interview;
  onEdit?: () => void;
  onDelete?: () => void;
  key?: React.Key;
}) => {
  const isDone = interview.interview_status === 'done';
  const isNotCompleted = interview.interview_status === 'not_completed';

  const badgeStyle = isDone
    ? { borderColor: '#10b981', backgroundColor: '#ecfdf5', color: '#047857', label: '🟢 Done' }
    : isNotCompleted
    ? { borderColor: '#f43f5e', backgroundColor: '#fff1f2', color: '#be123c', label: '🔴 Not Completed' }
    : { borderColor: '#eab308', backgroundColor: '#fefce8', color: '#854d0e', label: '🟡 Upcoming' };

  return (
    <div
      className="border bg-white p-4 rounded-xl shadow-xs"
      style={{
        borderColor: isDone ? '#10b98150' : isNotCompleted ? '#f43f5e50' : '#eab30850',
        backgroundColor: isDone ? '#ecfdf520' : isNotCompleted ? '#fff1f220' : '#fefce820',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
            style={{
              borderColor: badgeStyle.borderColor,
              backgroundColor: badgeStyle.backgroundColor,
              color: badgeStyle.color,
            }}
          >
            {badgeStyle.label}
          </span>

          {interview.interview_date && (
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              <Calendar className="h-3 w-3" />
              {formatLocalDate(interview.interview_date)}
            </span>
          )}

          {interview.interview_time && (
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              <Clock className="h-3 w-3" />
              {interview.interview_time}
            </span>
          )}

          {interview.interview_person && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
              <User className="h-3 w-3" />
              {interview.interview_person}
            </span>
          )}

          {interview.interview_score !== null && interview.interview_score !== undefined && (
            <span className="flex items-center gap-1 text-xs font-bold" style={{ color: ORANGE }}>
              <Star className="h-3 w-3 fill-current" />
              {interview.interview_score}/10
            </span>
          )}

          {interview.alert_enabled && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-orange-600">
              <Bell className="h-3 w-3" />
              Alert ON
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 print:hidden">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
              title="Edit this interview"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Delete this interview"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {interview.has_link && interview.interview_link && (
        <a
          href={interview.interview_link.startsWith('http')
            ? interview.interview_link
            : `https://${interview.interview_link}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline block"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{interview.interview_link}</span>
        </a>
      )}

      {interview.has_phone && interview.interview_phone && (
        <div className="mb-2 p-3 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <a
              href={`tel:${interview.interview_phone}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{interview.interview_phone}</span>
            </a>
            {interview.phone_status && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                interview.phone_status === 'call_completed'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : interview.phone_status === 'didnt_call'
                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}>
                {interview.phone_status === 'call_completed' ? 'Call Completed' : interview.phone_status === 'didnt_call' ? "Didn't Call" : 'Dismissed'}
              </span>
            )}
          </div>
          {interview.phone_comment && (
            <p className="text-xs text-gray-600 dark:text-gray-300 italic">
              {interview.phone_comment}
            </p>
          )}
        </div>
      )}

      {interview.interview_comment && (
        <p className="mt-2 whitespace-pre-wrap text-sm font-medium leading-relaxed text-gray-700">
          {interview.interview_comment}
        </p>
      )}
    </div>
  );
};

// ============================================================
// MAIN COMPONENT
// ============================================================
export function FollowupDetailsModal({ followup, onClose }: FollowupDetailsModalProps) {
  useLanguageSync();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);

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

  // States for nested add / edit modals
  const [isAddAssessmentOpen, setIsAddAssessmentOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);

  const [isAddInterviewOpen, setIsAddInterviewOpen] = useState(false);
  const [editingInterview, setEditingInterview] = useState<Interview | null>(null);

  const [emails, setEmails] = useState<Email[]>([]);
  const [isAddEmailOpen, setIsAddEmailOpen] = useState(false);
  const [editingEmail, setEditingEmail] = useState<Email | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [fetchedAssessments, fetchedInterviews, fetchedEmails] = await Promise.all([
        followupService.getAssessments(followup.id),
        followupService.getInterviews(followup.id),
        followupService.getEmails(followup.id),
      ]);
      setAssessments(fetchedAssessments);
      setInterviews(fetchedInterviews);
      setEmails(fetchedEmails);
    } catch (err) {
      console.error('Error fetching followup details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [followup.id]);

  const handleDeleteAssessment = async (id: string) => {
    if (!window.confirm('Confirm deletion of this assessment?')) return;
    try {
      await followupService.deleteAssessment(id, currentAdminEmail);
      await fetchData();
    } catch (err) {
      console.error(err);
      alert('Error during deletion.');
    }
  };

  const handleDeleteInterview = async (id: string) => {
    if (!window.confirm('Confirm deletion of this interview?')) return;
    try {
      await followupService.deleteInterview(id, currentAdminEmail);
      await fetchData();
    } catch (err) {
      console.error(err);
      alert('Error during deletion.');
    }
  };

  const handleDeleteEmail = async (id: string) => {
    if (!window.confirm('Confirm deletion of this email?')) return;
    try {
      await followupService.deleteEmail(id, currentAdminEmail);
      await fetchData();
    } catch (err) {
      console.error(err);
      alert('Error during deletion.');
    }
  };

  // Escape + lock body scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose]);

  return createPortal(
    <>
      {/* ===== OVERLAY PRINCIPAL ===== */}
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden bg-black/65 backdrop-blur-sm print:bg-white print:p-0 print:overflow-visible animate-in fade-in duration-200">
        <div className="fixed inset-0 print:hidden cursor-pointer" onClick={onClose} />

        <div
          className="relative z-10 my-auto flex max-h-[92vh] w-full max-w-4xl flex-col overflow-y-auto overscroll-contain bg-white rounded-3xl shadow-2xl print:my-0 print:h-auto print:max-h-none print:w-full print:max-w-none print:overflow-visible print:shadow-none animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ===== TOP ACTION BAR ===== */}
          <div
            className="sticky top-0 z-30 flex shrink-0 items-center justify-between border-b bg-white px-5 py-4 print:hidden"
            style={{ borderColor: `${BLUE}25` }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: BLUE }}
              >
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-[0.18em]"
                  style={{ color: BLUE }}
                >
                  Follow-up Record
                </p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">
                  {followup.organization_name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 cursor-pointer"
                style={{ borderColor: `${BLUE}45`, color: BLUE }}
                title="Print"
              >
                <Printer className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border bg-white transition-all hover:bg-gray-100 cursor-pointer"
                style={{ borderColor: `${BLUE}45`, color: BLUE }}
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* ===== DOCUMENT CONTENT ===== */}
          <div className="bg-white px-6 py-8 font-sans leading-relaxed text-gray-900 sm:px-10 lg:px-12 lg:py-10 print:p-0">

            {/* ===== DOCUMENT HEADER ===== */}
            <div className="mb-8 border-b-2 pb-6" style={{ borderColor: BLUE }}>
              <div className="w-full mb-6">
                <img
                  src="/header.png"
                  alt="Oversea Staffing Solution Header"
                  className="w-full h-auto object-contain"
                />
              </div>

              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1
                    className="font-serif text-2xl font-black uppercase tracking-tight sm:text-3xl"
                    style={{ color: BLUE }}
                  >
                    Organization Follow-up Record
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    Generated on: {new Date().toLocaleDateString('en-US')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <StatusBadge status={followup.status} />
                </div>
              </div>
            </div>

            {/* ===== ORGANIZATION PROFILE ===== */}
            <section
              className="mb-8 overflow-hidden border bg-white rounded-xl shadow-xs"
              style={{ borderColor: `${BLUE}30` }}
            >
              <div className="p-6">
                <div
                  className="mb-5 border-b pb-5"
                  style={{ borderColor: `${BLUE}18` }}
                >
                  <p
                    className="mb-1 text-xs font-bold uppercase tracking-[0.16em]"
                    style={{ color: ORANGE }}
                  >
                    Organization
                  </p>
                  <h2
                    className="font-serif text-3xl font-bold"
                    style={{ color: BLUE }}
                  >
                    {followup.organization_name}
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                  <div className="flex gap-3">
                    <User className="mt-0.5 h-4 w-4 shrink-0" style={{ color: BLUE }} />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Applicant Name
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {followup.person_name || 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <UserRound className="mt-0.5 h-4 w-4 shrink-0" style={{ color: BLUE }} />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Username
                      </span>
                      <span className="text-sm font-medium text-gray-900 font-mono">
                        {followup.user_name || 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Briefcase className="mt-0.5 h-4 w-4 shrink-0" style={{ color: ORANGE }} />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Status
                      </span>
                      <div className="mt-1">
                        <StatusBadge status={followup.status} />
                      </div>
                    </div>
                  </div>


                  <div className="flex gap-3">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" style={{ color: BLUE }} />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Created
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {formatTimestampLocal(followup.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" style={{ color: BLUE }} />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Last Updated
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {formatTimestampLocal(followup.updated_at)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ===== NOTES ===== */}
            {followup.notes && (
              <section className="mb-8">
                <SectionHeader
                  icon={<FileText className="h-4 w-4" />}
                  title="Notes"
                  description="General notes on this follow-up"
                />
                <div
                  className="border p-5 rounded-xl"
                  style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}03` }}
                >
                  <span className="block whitespace-pre-wrap text-sm font-medium leading-6 text-gray-700">
                    {followup.notes}
                  </span>
                </div>
              </section>
            )}

            {/* ===== COMMENT ===== */}
            {followup.comment && (
              <section className="mb-8">
                <SectionHeader
                  icon={<MessageSquare className="h-4 w-4" />}
                  title="Comment"
                  description="Additional comments"
                />
                <div
                  className="border p-5 rounded-xl"
                  style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}03` }}
                >
                  <span className="block whitespace-pre-wrap text-sm font-medium leading-6 text-gray-700">
                    {followup.comment}
                  </span>
                </div>
              </section>
            )}

            {/* ===== SECTION : ASSESSMENTS ===== */}
            <section className="mb-8">
              <SectionHeader
                icon={<ClipboardList className="h-4 w-4" />}
                title={`Assessments (${assessments.length})`}
                description={
                  assessments.length === 0
                    ? 'No assessments yet'
                    : `${assessments.filter(a => a.assessment_status === 'upcoming').length} upcoming • ${assessments.filter(a => a.assessment_status === 'done').length} done`
                }
                onAdd={() => {
                  setEditingAssessment(null);
                  setIsAddAssessmentOpen(true);
                }}
                addLabel="Add Assessment"
              />
              {loading ? (
                <div className="flex items-center justify-center border p-8 rounded-xl"
                  style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}04` }}>
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: BLUE }} />
                </div>
              ) : assessments.length === 0 ? (
                <div className="border p-5 text-sm text-gray-500 rounded-xl border-dashed"
                  style={{ borderColor: `${BLUE}30`, backgroundColor: `${BLUE}04` }}>
                  No assessments yet. Click "+ Add Assessment" to add one.
                </div>
              ) : (
                <div className="space-y-3">
                  {assessments.map((a) => (
                    <AssessmentCard
                      key={a.id}
                      assessment={a}
                      onEdit={() => {
                        setEditingAssessment(a);
                        setIsAddAssessmentOpen(true);
                      }}
                      onDelete={() => handleDeleteAssessment(a.id)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* ===== SECTION : INTERVIEWS ===== */}
            <section className="mb-8">
              <SectionHeader
                icon={<Video className="h-4 w-4" />}
                title={`Interviews (${interviews.length})`}
                description={
                  interviews.length === 0
                    ? 'No interviews yet'
                    : [
                        `${interviews.filter(i => i.interview_status === 'upcoming').length} upcoming`,
                        `${interviews.filter(i => i.interview_status === 'done').length} done`,
                        interviews.filter(i => i.interview_status === 'not_completed').length > 0
                          ? `${interviews.filter(i => i.interview_status === 'not_completed').length} not completed`
                          : null,
                      ].filter(Boolean).join(' • ')
                }
                onAdd={() => {
                  setEditingInterview(null);
                  setIsAddInterviewOpen(true);
                }}
                addLabel="Add Interview"
              />

              {loading ? (
                <div className="flex items-center justify-center border p-8 rounded-xl"
                  style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}04` }}>
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: BLUE }} />
                </div>
              ) : interviews.length === 0 ? (
                <div className="border p-5 text-sm text-gray-500 rounded-xl border-dashed"
                  style={{ borderColor: `${BLUE}30`, backgroundColor: `${BLUE}04` }}>
                  No interviews yet. Click "+ Add Interview" to add one.
                </div>
              ) : (
                <div className="space-y-3">
                  {interviews.map((i) => (
                    <InterviewCard
                      key={i.id}
                      interview={i}
                      onEdit={() => {
                        setEditingInterview(i);
                        setIsAddInterviewOpen(true);
                      }}
                      onDelete={() => handleDeleteInterview(i.id)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* ===== SECTION : EMAILS ===== */}
            <section className="mb-8">
              <SectionHeader
                icon={<Mail className="h-4 w-4" />}
                title={`Emails (${emails.length})`}
                description={emails.length === 0 ? 'No emails yet' : `${emails.length} email${emails.length > 1 ? 's' : ''}`}
                onAdd={() => {
                  setEditingEmail(null);
                  setIsAddEmailOpen(true);
                }}
                addLabel="Add Email"
              />

              {loading ? (
                <div className="flex items-center justify-center border p-8 rounded-xl"
                  style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}04` }}>
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: BLUE }} />
                </div>
              ) : emails.length === 0 ? (
                <div className="border p-5 text-sm text-gray-500 rounded-xl border-dashed"
                  style={{ borderColor: `${BLUE}30`, backgroundColor: `${BLUE}04` }}>
                  No emails yet. Click "+ Add Email" to add one.
                </div>
              ) : (
                <div className="space-y-3">
                  {emails.map((em) => (
                    <div
                      key={em.id}
                      className="p-4 rounded-xl border-2 bg-blue-50/40 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800 relative group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="text-sm font-bold text-gray-900 dark:text-white">{em.name || 'Untitled'}</span>
                        </div>
                        {em.email_date && (
                          <span className="text-xs text-gray-500 flex items-center gap-1 shrink-0">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatLocalDate(em.email_date)}
                          </span>
                        )}
                      </div>

                      {em.email_address && (
                        <div className="text-xs text-blue-600 dark:text-blue-400 mb-1 flex items-center gap-1">
                          <AtSign className="w-3.5 h-3.5 shrink-0" />
                          <span>{em.email_address}</span>
                        </div>
                      )}

                      {em.username && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 mb-1 flex items-center gap-1">
                          <User className="w-3.5 h-3.5 shrink-0" />
                          <span>{em.username}</span>
                        </div>
                      )}

                      {em.content && (
                        <p className="text-xs text-gray-700 dark:text-gray-300 mt-2 whitespace-pre-wrap leading-relaxed">
                          {em.content}
                        </p>
                      )}

                      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmail(em);
                            setIsAddEmailOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-white dark:bg-gray-800 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-gray-200 dark:border-gray-700 shadow-sm transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEmail(em.id)}
                          className="p-1.5 rounded-lg bg-white dark:bg-gray-800 text-gray-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-gray-200 dark:border-gray-700 shadow-sm transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ===== FOOTER ===== */}
            <div className="mt-10 border-t-2 pt-5" style={{ borderColor: BLUE }}>
              <div className="flex flex-col gap-3 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" style={{ color: BLUE }} />
                  <span>Confidential Follow-up Record</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>Oversea Staffing Solution</span>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: ORANGE }} />
                  <span>Human Resources</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== NESTED MODALS (ADD & EDIT) ===== */}
      {isAddAssessmentOpen && (
        <AddAssessmentModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialAssessment={editingAssessment}
          currentAdminEmail={currentAdminEmail}
          onClose={() => {
            setIsAddAssessmentOpen(false);
            setEditingAssessment(null);
          }}
          onSuccess={() => {
            setIsAddAssessmentOpen(false);
            setEditingAssessment(null);
            fetchData();
          }}
        />
      )}

      {isAddInterviewOpen && (
        <AddInterviewModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialInterview={editingInterview}
          currentAdminEmail={currentAdminEmail}
          onClose={() => {
            setIsAddInterviewOpen(false);
            setEditingInterview(null);
          }}
          onSuccess={() => {
            setIsAddInterviewOpen(false);
            setEditingInterview(null);
            fetchData();
          }}
        />
      )}

      {isAddEmailOpen && (
        <AddEmailModal
          followupId={followup.id}
          organizationName={followup.organization_name}
          initialEmail={editingEmail}
          currentAdminEmail={currentAdminEmail}
          onClose={() => {
            setIsAddEmailOpen(false);
            setEditingEmail(null);
          }}
          onSuccess={() => {
            setIsAddEmailOpen(false);
            setEditingEmail(null);
            fetchData();
          }}
        />
      )}
    </>,
    document.body
  );
}

export default FollowupDetailsModal;
