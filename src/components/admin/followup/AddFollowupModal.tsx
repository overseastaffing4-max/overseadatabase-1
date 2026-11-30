import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Building2, User, UserRound, Loader2, AlertCircle, Pencil, Save,
  ClipboardList, Plus, Video, Trash2, Calendar, Mail, Users,
} from 'lucide-react';
import { followupService, FollowupWithStats } from '../../../services/followupService';
import type { Assessment, Interview, Email } from '../../../services/followupService';
import { formatLocalDate } from '../../../utils/dateUtils';
import { AddAssessmentModal } from './AddAssessmentModal';
import { AddInterviewModal } from './AddInterviewModal';
import { AddEmailModal } from './AddEmailModal';
import { followupUsersService } from '../../../services/followupUsersService';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

// ✅ Liste fixe des responsables autorisés
export const FOLLOWUP_USERNAMES = [
  'Demo User',
  'JEAN PATRICK FRANCOIS',
  'Michel aupont',
  'Nadege Legerme',
  'MAGDALA JN SIMON',
  'Jean Thyvelt Bataille',
  'PAUL WESNY',
  'VILMONT TRISHA',
  'Christyne Dorisme',
  'Patrick Joseph',
  'Alain Icart',
  'Dexter Matador Mckinley',
  'Alain Laveaud',
  'Maccimene Jean',
  'Lumeus Roydnel',
  'Shella Delarose',
  'Stephan Philippe',
  'Jean Duken Choisil',
  'Judson Chervil',
] as const;

// ✅ Mapping officiel : email admin → nom applicant
export const APPLICANT_NAME_MAP: Record<string, string> = {
  'mikethompson@overseastaffingsolutions.com': 'Mike Thompson',
  'rodney@overseastaffingsolutions.com': 'Rodney Hentz Joseph',
  'achley@overseastaffingsolutions.com': 'Achley Cherie',
  'stanley@overseastaffingsolutions.com': 'Stanley Pierre Etienne',
  'henrysobner@overseastaffingsolutions.com': 'Henry Sobner',
};

export function getApplicantNameFromEmail(email: string | null | undefined): string {
  if (!email) return '';
  const clean = email.trim().toLowerCase();
  return APPLICANT_NAME_MAP[clean] || '';
}

interface AddFollowupModalProps {
  onClose: () => void;
  onSuccess: () => void;
  initialData?: FollowupWithStats | null;
  currentAdminEmail?: string;
}

export function AddFollowupModal({ onClose, onSuccess, initialData, currentAdminEmail }: AddFollowupModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const isEditing = !!initialData;

  const [applicantMap, setApplicantMap] = useState<Record<string, string>>({});
  const [dynamicUsernames, setDynamicUsernames] = useState<string[]>([...FOLLOWUP_USERNAMES]);
  const [loadingApplicants, setLoadingApplicants] = useState(true);

  const [personName, setPersonName] = useState(initialData?.person_name || '');
  const [organizationName, setOrganizationName] = useState(initialData?.organization_name || '');
  const [userName, setUserName] = useState(initialData?.user_name || '');
  const [status, setStatus] = useState<'in_progress' | 'completed' | 'rejected' | 'not_qualified'>(
    (initialData?.status as any) || 'in_progress'
  );
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [comment, setComment] = useState(initialData?.comment || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Charger les applicants au mount
  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoadingApplicants(true);
      try {
        const list = await followupUsersService.getAllApplicants(true);
        const map: Record<string, string> = {};
        list.forEach(a => {
          const key = (a.admin_email || a.email || '').toLowerCase().trim();
          if (key) map[key] = a.applicant_name;
        });
        if (!isMounted) return;
        setApplicantMap(map);

        // Auto-fill personName si vide ET si on n'est pas en mode édition avec un nom existant
        if (!initialData?.person_name && currentAdminEmail) {
          const auto = map[currentAdminEmail.toLowerCase().trim()];
          if (auto) setPersonName(auto);
        }
      } catch (err) {
        console.warn('Erreur chargement applicants:', err);
      } finally {
        if (isMounted) setLoadingApplicants(false);
      }
    };
    load();

    followupUsersService.getActiveUsernameList().then(list => {
      if (isMounted && list.length > 0) {
        setDynamicUsernames(list);
      }
    }).catch(() => {});

    return () => { isMounted = false; };
  }, [currentAdminEmail, initialData]);

  const cleanAdminEmail = (currentAdminEmail || '').trim().toLowerCase();

  // Session admin & principal admin check
  const session = JSON.parse(
    sessionStorage.getItem('followup_settings_session') ||
    sessionStorage.getItem('super_admin_session') ||
    sessionStorage.getItem('project_session') ||
    '{}'
  );
  const PRINCIPAL_EMAILS = [
    'mikethompson@overseastaffingsolutions.com',
    'rodney@overseastaffingsolutions.com',
  ];
  const PRINCIPAL_ROLES = ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'];
  const isPrincipalAdmin =
    PRINCIPAL_EMAILS.includes(cleanAdminEmail) ||
    PRINCIPAL_EMAILS.includes((session?.email || session?.nameUser || '').toLowerCase().trim()) ||
    PRINCIPAL_ROLES.includes((session?.role || '').toLowerCase().trim());


  // ✅ NOUVEAU : Pending assessments, interviews & emails (mode création)
  const [pendingAssessments, setPendingAssessments] = useState<Partial<Assessment>[]>([]);
  const [pendingInterviews, setPendingInterviews] = useState<Partial<Interview>[]>([]);
  const [pendingEmails, setPendingEmails] = useState<Partial<Email>[]>([]);

  // Modales pending
  const [isPendingAssessmentOpen, setIsPendingAssessmentOpen] = useState(false);
  const [isPendingInterviewOpen, setIsPendingInterviewOpen] = useState(false);
  const [isPendingEmailOpen, setIsPendingEmailOpen] = useState(false);

  // ✅ NOUVEAU : Items existants (mode édition)
  const [existingAssessments, setExistingAssessments] = useState<Assessment[]>([]);
  const [existingInterviews, setExistingInterviews] = useState<Interview[]>([]);
  const [existingEmails, setExistingEmails] = useState<Email[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(false);

  // Modales pour ajout/édition en mode édition
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [editingInterview, setEditingInterview] = useState<Interview | null>(null);
  const [isInterviewModalOpen, setIsInterviewModalOpen] = useState(false);
  const [editingEmail, setEditingEmail] = useState<Email | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  const fetchExistingItems = async () => {
    if (!initialData?.id) return;
    setLoadingExisting(true);
    try {
      const [ass, ints, ems] = await Promise.all([
        followupService.getAssessments(initialData.id),
        followupService.getInterviews(initialData.id),
        followupService.getEmails(initialData.id),
      ]);
      setExistingAssessments(ass);
      setExistingInterviews(ints);
      setExistingEmails(ems);
    } catch (e) {
      console.warn('Erreur chargement assessments/interviews/emails existants:', e);
    } finally {
      setLoadingExisting(false);
    }
  };

  useEffect(() => {
    if (isEditing && initialData?.id) {
      fetchExistingItems();
    }
  }, [isEditing, initialData?.id]);

  const handleDeleteExistingAssessment = async (id: string) => {
    if (!window.confirm("Confirm deletion of this assessment?")) return;
    try {
      await followupService.deleteAssessment(id, currentAdminEmail);
      await fetchExistingItems();
    } catch (err) {
      console.error(err);
      alert("Error deleting assessment.");
    }
  };

  const handleDeleteExistingInterview = async (id: string) => {
    if (!window.confirm("Confirm deletion of this interview?")) return;
    try {
      await followupService.deleteInterview(id, currentAdminEmail);
      await fetchExistingItems();
    } catch (err) {
      console.error(err);
      alert("Error deleting interview.");
    }
  };

  const handleDeleteExistingEmail = async (id: string) => {
    if (!window.confirm("Confirm deletion of this email?")) return;
    try {
      await followupService.deleteEmail(id, currentAdminEmail);
      await fetchExistingItems();
    } catch (err) {
      console.error(err);
      alert("Error deleting email.");
    }
  };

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

  // ✅ Ajout pending assessment
  const handleAddPendingAssessment = () => {
    if (!organizationName.trim()) {
      setError("Please enter the organization name first.");
      return;
    }
    setError('');
    setIsPendingAssessmentOpen(true);
  };

  // ✅ Ajout pending interview
  const handleAddPendingInterview = () => {
    if (!organizationName.trim()) {
      setError("Please enter the organization name first.");
      return;
    }
    setError('');
    setIsPendingInterviewOpen(true);
  };

  // ✅ Ajout pending email
  const handleAddPendingEmail = () => {
    if (!organizationName.trim()) {
      setError("Please enter the organization name first.");
      return;
    }
    setError('');
    setIsPendingEmailOpen(true);
  };

  // ✅ Suppression pending assessment
  const handleRemovePendingAssessment = (index: number) => {
    setPendingAssessments(prev => prev.filter((_, i) => i !== index));
  };

  // ✅ Suppression pending interview
  const handleRemovePendingInterview = (index: number) => {
    setPendingInterviews(prev => prev.filter((_, i) => i !== index));
  };

  // ✅ Suppression pending email
  const handleRemovePendingEmail = (index: number) => {
    setPendingEmails(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationName.trim()) {
      setError("Organization name is required.");
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (isEditing && initialData) {
        // MODE ÉDITION
        await followupService.updateFollowup(initialData.id, {
          organization_name: organizationName.trim(),
          person_name: personName.trim() || null,
          user_name: userName.trim() || null,
          status,
          notes: notes.trim() || null,
          comment: comment.trim() || null,
        }, currentAdminEmail);
        onSuccess();
      } else {
        // ✅ MODE CRÉATION : créer le follow-up PUIS les items pending
        const createdFollowup = await followupService.createFollowup({
          organization_name: organizationName.trim(),
          person_name: personName.trim() || null,
          user_name: userName.trim() || null,
          status,
          notes: notes.trim() || null,
          comment: comment.trim() || null,
        }, currentAdminEmail);

        // Créer les assessments pending
        for (const ass of pendingAssessments) {
          try {
            await followupService.createAssessment({
              ...ass,
              followup_id: createdFollowup.id,
            }, currentAdminEmail);
          } catch (err) {
            console.warn('Erreur création assessment pending:', err);
          }
        }

        // Créer les interviews pending
        for (const int of pendingInterviews) {
          try {
            await followupService.createInterview({
              ...int,
              followup_id: createdFollowup.id,
            }, currentAdminEmail);
          } catch (err) {
            console.warn('Erreur création interview pending:', err);
          }
        }

        // Créer les emails pending
        for (const em of pendingEmails) {
          try {
            await followupService.createEmail({
              ...em,
              followup_id: createdFollowup.id,
            }, currentAdminEmail);
          } catch (err) {
            console.warn('Erreur création email pending:', err);
          }
        }

        onSuccess();
      }
    } catch (err: any) {
      console.error(err);
      setError(
        isEditing
          ? 'Error updating follow-up.'
          : 'Error creating follow-up.'
      );
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 overflow-hidden">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose} />

      <div
        className="relative w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-white dark:bg-[#111827] border-b border-[#110195]/15 dark:border-gray-800">
          <div className="relative">
            <img
              src="/header.png"
              alt="Header Banner"
              draggable={false}
              className="block w-full h-[85px] object-contain bg-white dark:bg-[#111827]"
            />
            {isPrincipalAdmin && (
              <a
                href="/followup/setting?tab=users"
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-3 right-14 z-20 h-9 px-3 flex items-center gap-1.5 rounded-full bg-white dark:bg-gray-800 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 hover:bg-purple-600 hover:text-white transition-all shadow-sm text-xs font-bold"
                title="Manage Applicants & Usernames"
              >
                <Users className="w-4 h-4" />
                <span>Users</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-[#110195] hover:bg-[#110195] hover:text-white transition-all shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="px-6 py-3 bg-[#110195]/[0.04] dark:bg-gray-800/40 border-t border-[#FC9905]/20">
            <div className="flex items-center gap-2">
              {isEditing ? (
                <Pencil className="w-5 h-5 text-[#FC9905]" />
              ) : (
                <Building2 className="w-5 h-5 text-[#FC9905]" />
              )}
              <h2 className="text-lg font-bold text-[#110195] dark:text-white">
                {isEditing ? 'Edit Follow-up' : 'New Follow-up'}
              </h2>
            </div>
            {isEditing && initialData && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 ml-7">
                Editing follow-up for <strong>{initialData.organization_name}</strong>
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Organization Name *</label>
            <div className="relative">
              <Building2 className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                required
                placeholder="ex: Google Inc."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {/* Applicant Name — READ ONLY (auto-rempli) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Applicant Name (Person)
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={personName}
                readOnly
                disabled
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-900/60 text-gray-600 dark:text-gray-400 text-sm outline-none cursor-not-allowed font-semibold"
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Auto-detected from your administrator account
            </p>
          </div>

          {!personName && !initialData && !loadingApplicants && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {t(
                  `Votre email (${currentAdminEmail || 'non renseigné'}) n'est pas reconnu dans le système. Le nom d'applicant ne peut pas être auto-détecté. Contactez un administrateur.`,
                  `Your email (${currentAdminEmail || 'not provided'}) is not recognized in the system. The applicant name cannot be auto-detected. Contact an administrator.`
                )}
              </span>
            </div>
          )}

          {/* USERNAME : Dropdown avec liste dynamique */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Username 
            </label>
            <div className="relative">
              <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
              <select
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer appearance-none"
              >
                <option value="">— Select a username —</option>
                {dynamicUsernames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                {userName && !dynamicUsernames.includes(userName) && (
                  <option value={userName}>{userName} (former)</option>
                )}
              </select>
              <svg
                className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          {/* Status (Plein largeur, Priority supprimée) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Status</label>
            <select
              value={status}
              onChange={(e: any) => setStatus(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
            >
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
              <option value="not_qualified">{t('Non Qualifié', 'Not Qualified')}</option>
            </select>
          </div>

          {/* ✅ NOUVEAU : Section Assessments, Interviews & Emails pending (mode création uniquement) */}
          {!isEditing && (
            <div className="space-y-3 pt-1">
              {/* Boutons d'ajout */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleAddPendingAssessment}
                  className="flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl bg-gradient-to-tr from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white text-[11px] font-bold shadow-md shadow-purple-500/20 transition-all cursor-pointer active:scale-98"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Assessment</span>
                  {pendingAssessments.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/25 text-[10px]">
                      {pendingAssessments.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleAddPendingInterview}
                  className="flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-[11px] font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer active:scale-98"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <Video className="w-3.5 h-3.5" />
                  <span>Interview</span>
                  {pendingInterviews.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/25 text-[10px]">
                      {pendingInterviews.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleAddPendingEmail}
                  className="flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl bg-gradient-to-tr from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white text-[11px] font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer active:scale-98"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                  {pendingEmails.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/25 text-[10px]">
                      {pendingEmails.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Liste des assessments pending */}
              {pendingAssessments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    Assessments to create ({pendingAssessments.length})
                  </p>
                  {pendingAssessments.map((ass, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800"
                    >
                      <div className="w-8 h-8 rounded-lg bg-purple-500 flex items-center justify-center shrink-0">
                        <ClipboardList className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="font-bold text-purple-900 dark:text-purple-200">
                          Assessment {ass.assessment_status === 'upcoming' ? '(Pending)' : ass.assessment_status === 'done' ? '(Completed)' : '(Not Completed)'}
                        </div>
                        {ass.assessment_date && (
                          <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                            <Calendar className="w-3 h-3 inline mr-1" />
                            Date: {formatLocalDate(ass.assessment_date)}
                          </div>
                        )}
                        {ass.assessment_deadline && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                            Deadline: {formatLocalDate(ass.assessment_deadline)}
                          </div>
                        )}
                        {ass.assessment_comment && (
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {ass.assessment_comment}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePendingAssessment(idx)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        title="Delete this assessment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Liste des interviews pending */}
              {pendingInterviews.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Interviews to create ({pendingInterviews.length})
                  </p>
                  {pendingInterviews.map((int, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center shrink-0">
                        <Video className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="font-bold text-amber-900 dark:text-amber-200">
                          Interview {int.interview_status === 'upcoming' ? '(Pending)' : int.interview_status === 'done' ? '(Completed)' : '(Not Completed)'}
                        </div>
                        {int.interview_date && (
                          <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                            <Calendar className="w-3 h-3 inline mr-1" />
                            {formatLocalDate(int.interview_date)}
                            {int.interview_time && ` at ${int.interview_time}`}
                          </div>
                        )}
                        {int.interview_comment && (
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {int.interview_comment}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePendingInterview(idx)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        title="Delete this interview"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Liste des emails pending */}
              {pendingEmails.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Emails to create ({pendingEmails.length})
                  </p>
                  {pendingEmails.map((em, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="font-bold text-blue-900 dark:text-blue-200">
                          {em.name || 'Untitled Email'}
                        </div>
                        {em.email_address && (
                          <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                            {em.email_address}
                          </div>
                        )}
                        {em.email_date && (
                          <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                            <Calendar className="w-3 h-3 inline mr-1" />
                            {formatLocalDate(em.email_date)}
                          </div>
                        )}
                        {em.content && (
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {em.content}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePendingEmail(idx)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        title="Delete this email"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ✅ Section Assessments, Interviews & Emails existants (mode édition) */}
          {isEditing && initialData && (
            <div className="space-y-4 pt-1 border-t border-gray-100 dark:border-gray-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                    Linked Assessments, Interviews & Emails
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Manage items for this follow-up directly
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAssessment(null);
                      setIsAssessmentModalOpen(true);
                    }}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] sm:text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <ClipboardList className="w-3 h-3" />
                    <span>+ Assessment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingInterview(null);
                      setIsInterviewModalOpen(true);
                    }}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#FC9905] hover:bg-[#e68a00] text-white text-[10px] sm:text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <Video className="w-3 h-3" />
                    <span>+ Interview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEmail(null);
                      setIsEmailModalOpen(true);
                    }}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] sm:text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <Mail className="w-3 h-3" />
                    <span>+ Email</span>
                  </button>
                </div>
              </div>

              {loadingExisting ? (
                <div className="p-4 text-center text-xs text-gray-400">
                  <Loader2 className="w-4 h-4 animate-spin mx-auto text-[#FC9905] mb-1" />
                  <span>Loading items...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Assessments existants */}
                  {existingAssessments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                        Assessments ({existingAssessments.length})
                      </p>
                      {existingAssessments.map((ass) => (
                        <div
                          key={ass.id}
                          className="flex items-start gap-3 p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800"
                        >
                          <div className="w-8 h-8 rounded-lg bg-purple-500 flex items-center justify-center shrink-0">
                            <ClipboardList className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="font-bold text-purple-900 dark:text-purple-200">
                              Assessment {ass.assessment_status === 'done' ? '(Done)' : ass.assessment_status === 'not_completed' ? '(Not Completed)' : '(Upcoming)'}
                            </div>
                            {ass.assessment_date && (
                              <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                                <Calendar className="w-3 h-3 inline mr-1" />
                                Date : {formatLocalDate(ass.assessment_date)}
                              </div>
                            )}
                            {ass.assessment_deadline && (
                              <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                                Deadline : {formatLocalDate(ass.assessment_deadline)}
                              </div>
                            )}
                            {ass.assessment_comment && (
                              <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                                {ass.assessment_comment}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAssessment(ass);
                                setIsAssessmentModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors cursor-pointer"
                              title="Edit this assessment"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExistingAssessment(ass.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete this assessment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Interviews existantes */}
                  {existingInterviews.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Interviews ({existingInterviews.length})
                      </p>
                      {existingInterviews.map((int) => (
                        <div
                          key={int.id}
                          className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"
                        >
                          <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center shrink-0">
                            <Video className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="font-bold text-amber-900 dark:text-amber-200">
                              Interview {int.interview_status === 'done' ? '(Done)' : int.interview_status === 'not_completed' ? '(Not Completed)' : '(Upcoming)'}
                            </div>
                            {int.interview_date && (
                              <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                                <Calendar className="w-3 h-3 inline mr-1" />
                                {formatLocalDate(int.interview_date)}
                                {int.interview_time && ` at ${int.interview_time}`}
                              </div>
                            )}
                            {int.interview_comment && (
                              <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                                {int.interview_comment}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingInterview(int);
                                setIsInterviewModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer"
                              title="Edit this interview"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExistingInterview(int.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete this interview"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Emails existants */}
                  {existingEmails.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Emails ({existingEmails.length})
                      </p>
                      {existingEmails.map((em) => (
                        <div
                          key={em.id}
                          className="flex items-start gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                        >
                          <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="font-bold text-blue-900 dark:text-blue-200">
                              {em.name || 'Untitled Email'}
                            </div>
                            {em.email_address && (
                              <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                                {em.email_address}
                              </div>
                            )}
                            {em.email_date && (
                              <div className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                                <Calendar className="w-3 h-3 inline mr-1" />
                                {formatLocalDate(em.email_date)}
                              </div>
                            )}
                            {em.content && (
                              <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                                {em.content}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmail(em);
                                setIsEmailModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
                              title="Edit this email"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExistingEmail(em.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete this email"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {existingAssessments.length === 0 && existingInterviews.length === 0 && existingEmails.length === 0 && (
                    <div className="p-3 text-center text-xs text-gray-400 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                      No linked assessment, interview, or email at this time.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              {t('Notes', 'Notes')}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder={t('Notes initiales...', 'Initial notes...')}
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              {t('Commentaire', 'Comment')}
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder={t('Commentaires additionnels...', 'Additional comments...')}
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-[#FC9905] text-white font-bold rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {!loading && isEditing && <Save className="w-4 h-4" />}
              {isEditing ? 'Update' : 'Create'}
            </button>
          </div>
        </form>

        {/* ✅ Modales en mode pending (mode création) */}
        {isPendingAssessmentOpen && (
          <AddAssessmentModal
            pendingMode
            organizationName={organizationName}
            onPendingSave={(data) => {
              setPendingAssessments(prev => [...prev, data]);
            }}
            onClose={() => setIsPendingAssessmentOpen(false)}
            onSuccess={() => setIsPendingAssessmentOpen(false)}
          />
        )}

        {isPendingInterviewOpen && (
          <AddInterviewModal
            pendingMode
            organizationName={organizationName}
            onPendingSave={(data) => {
              setPendingInterviews(prev => [...prev, data]);
            }}
            onClose={() => setIsPendingInterviewOpen(false)}
            onSuccess={() => setIsPendingInterviewOpen(false)}
          />
        )}

        {isPendingEmailOpen && (
          <AddEmailModal
            pendingMode
            organizationName={organizationName}
            onPendingSave={(data) => {
              setPendingEmails(prev => [...prev, data]);
            }}
            onClose={() => setIsPendingEmailOpen(false)}
            onSuccess={() => setIsPendingEmailOpen(false)}
          />
        )}

        {/* ✅ Modales en mode direct (mode édition) */}
        {isAssessmentModalOpen && initialData && (
          <AddAssessmentModal
            followupId={initialData.id}
            organizationName={organizationName || initialData.organization_name}
            initialAssessment={editingAssessment}
            currentAdminEmail={currentAdminEmail}
            onClose={() => {
              setIsAssessmentModalOpen(false);
              setEditingAssessment(null);
            }}
            onSuccess={() => {
              setIsAssessmentModalOpen(false);
              setEditingAssessment(null);
              fetchExistingItems();
            }}
          />
        )}

        {isInterviewModalOpen && initialData && (
          <AddInterviewModal
            followupId={initialData.id}
            organizationName={organizationName || initialData.organization_name}
            initialInterview={editingInterview}
            currentAdminEmail={currentAdminEmail}
            onClose={() => {
              setIsInterviewModalOpen(false);
              setEditingInterview(null);
            }}
            onSuccess={() => {
              setIsInterviewModalOpen(false);
              setEditingInterview(null);
              fetchExistingItems();
            }}
          />
        )}

        {isEmailModalOpen && initialData && (
          <AddEmailModal
            followupId={initialData.id}
            organizationName={organizationName || initialData.organization_name}
            initialEmail={editingEmail}
            currentAdminEmail={currentAdminEmail}
            onClose={() => {
              setIsEmailModalOpen(false);
              setEditingEmail(null);
            }}
            onSuccess={() => {
              setIsEmailModalOpen(false);
              setEditingEmail(null);
              fetchExistingItems();
            }}
          />
        )}
      </div>
    </div>,
    document.body
  );
}

export default AddFollowupModal;