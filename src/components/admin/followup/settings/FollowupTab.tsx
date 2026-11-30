// src/components/admin/followup/settings/FollowupTab.tsx
import React, { useState, useEffect } from 'react';
import {
  ClipboardList, Search, Filter, Plus, Video,
  Building2, CheckCircle2, Loader2, X, RefreshCw,
  AlertCircle, Eye, Pencil, Trash2, AlertTriangle, Mail, Info,
} from 'lucide-react';
import { followupService, FollowupWithStats } from '../../../../services/followupService';
import { formatTimestampLocal } from '../../../../utils/dateUtils';
import { AddFollowupModal } from '../AddFollowupModal';
import { AddAssessmentModal } from '../AddAssessmentModal';
import { AddInterviewModal } from '../AddInterviewModal';
import { AddEmailModal } from '../AddEmailModal';
import { FollowupDetailsModal } from '../FollowupDetailsModal';
import { FollowupItemsDetailsModal } from '../FollowupItemsDetailsModal';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';

interface FollowupTabProps {
  adminEmail?: string;
}

export default function FollowupTab({ adminEmail }: FollowupTabProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [followups, setFollowups] = useState<FollowupWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals state
  const [isAddFollowupOpen, setIsAddFollowupOpen] = useState(false);
  const [isAddAssessmentOpen, setIsAddAssessmentOpen] = useState(false);
  const [isAddInterviewOpen, setIsAddInterviewOpen] = useState(false);
  const [isAddEmailOpen, setIsAddEmailOpen] = useState(false);
  const [selectedFollowupDetails, setSelectedFollowupDetails] = useState<FollowupWithStats | null>(null);
  const [selectedItemsModal, setSelectedItemsModal] = useState<{
    followup: FollowupWithStats;
    tab: 'assessments' | 'interviews' | 'emails';
  } | null>(null);

  // État pour l'édition
  const [editingFollowup, setEditingFollowup] = useState<FollowupWithStats | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Session & Rôles
  const session = JSON.parse(
    sessionStorage.getItem('followup_settings_session') ||
    sessionStorage.getItem('super_admin_session') ||
    sessionStorage.getItem('project_session') ||
    '{}'
  );
  const currentEmail = (session?.nameUser || session?.email || adminEmail || '').toLowerCase().trim();
  const currentRole = String(session?.role || '').toLowerCase().trim();

  const PRINCIPAL_ROLES = ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'];
  const PRINCIPAL_EMAILS = ['mikethompson@overseastaffingsolutions.com', 'rodney@overseastaffingsolutions.com'];
  const isPrincipal = PRINCIPAL_ROLES.includes(currentRole) || PRINCIPAL_EMAILS.includes(currentEmail);

  // Auth vérifiée dans le settings
  const isAuthVerified = (() => {
    try {
      return sessionStorage.getItem('followup_settings_authenticated') === 'true';
    } catch { return false; }
  })();

  // Suppression & Approbation
  const [deleteConfirm, setDeleteConfirm] = useState<{
    followup: FollowupWithStats;
    action: 'direct' | 'request' | 'approve' | 'reject';
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchFollowups = async () => {
    setLoading(true);
    try {
      const data = await followupService.getAllFollowupsWithStats();
      // ✅ FILTRE : principal voit tout, secondaire voit seulement les siens
      const filtered = isPrincipal
        ? data
        : data.filter(f => (f.creator_email || '').toLowerCase() === currentEmail);
      setFollowups(filtered);
    } catch (err) {
      console.warn('Erreur chargement follow-ups:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFollowups();
  }, [currentEmail, isPrincipal]);

  // Filter followups
  const filteredFollowups = followups.filter((f) => {
    const org = (f.organization_name || '').toLowerCase();
    const person = (f.person_name || '').toLowerCase();
    const user = (f.user_name || '').toLowerCase();
    const notes = (f.notes || '').toLowerCase();
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch = !q || org.includes(q) || person.includes(q) || user.includes(q) || notes.includes(q);
    const matchesStatus = statusFilter === 'all' || f.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border border-yellow-500/30 flex items-center gap-1.5 w-max">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
            <span>Pending</span>
          </span>
        );
      case 'in_progress':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 flex items-center gap-1.5 w-max">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            <span>In Progress</span>
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 w-max">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Completed</span>
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1.5 w-max">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Rejected</span>
          </span>
        );
      case 'not_qualified':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30 flex items-center gap-1.5 w-max">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            <span>Not Qualified</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-500/10 text-gray-700 dark:text-gray-300 border border-gray-500/20">
            {status}
          </span>
        );
    }
  };

  const handleActionClick = (type: 'assessment' | 'interview') => {
    if (type === 'assessment') setIsAddAssessmentOpen(true);
    if (type === 'interview') setIsAddInterviewOpen(true);
  };

  const handleOpenEdit = (followup: FollowupWithStats) => {
    setEditingFollowup(followup);
  };

  const handleDeleteClick = (f: FollowupWithStats) => {
    if (f.delete_pending) {
      if (isPrincipal) {
        // Principal can approve or reject
        setDeleteConfirm({ followup: f, action: 'approve' });
      } else {
        // Secondary: notify
        alert(`Deletion requested by ${f.delete_requested_by || 'an admin'}. Pending approval by a principal admin.`);
      }
    } else {
      if (isPrincipal) {
        setDeleteConfirm({ followup: f, action: 'direct' });
      } else {
        setDeleteConfirm({ followup: f, action: 'request' });
      }
    }
  };

  const handleConfirmDeleteAction = async (forcedAction?: 'direct' | 'request' | 'approve' | 'reject') => {
    if (!deleteConfirm) return;
    const { followup } = deleteConfirm;
    const action = forcedAction || deleteConfirm.action;
    setSaving(true);

    try {
      if (action === 'direct') {
        // Principal: direct deletion
        await followupService.deleteFollowup(followup.id, currentEmail);
        setSuccessToast(`Follow-up "${followup.organization_name}" deleted.`);
      } else if (action === 'request') {
        // Secondary: mark pending
        await followupService.requestDeleteFollowup(followup.id, currentEmail);
        setSuccessToast(`Deletion request submitted for "${followup.organization_name}".`);
      } else if (action === 'approve') {
        // Principal approves -> actual deletion
        await followupService.deleteFollowup(followup.id, currentEmail);
        setSuccessToast(`Deletion approved and executed for "${followup.organization_name}".`);
      } else if (action === 'reject') {
        // Principal rejects -> cancel request
        await followupService.rejectDeleteFollowup(followup.id);
        setSuccessToast(`Deletion request rejected for "${followup.organization_name}".`);
      }
      setDeleteConfirm(null);
      await fetchFollowups();
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err: any) {
      alert(`Error: ${err?.message || 'Unable to perform this action.'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <ClipboardList className="w-6 h-6 text-[#FC9905]" />
            <span>{t('Gestion des Follow-ups', 'Follow-ups Management')} ({filteredFollowups.length})</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t('Visualisez et suivez l\'ensemble des dossiers, assessments et interviews', 'View and track all follow-up records, assessments, and interviews')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Refresh Button */}
          <button
            type="button"
            onClick={fetchFollowups}
            disabled={loading}
            className="p-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            title={t('Actualiser la liste', 'Refresh list')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          </button>

          {/* Action Modals Triggers */}
          <button
            type="button"
            onClick={() => handleActionClick('assessment')}
            className="px-3 py-2 bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer whitespace-nowrap"
            title={t('Planifier un assessment', 'Schedule assessment')}
          >
            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
            <span>+ Assessment</span>
          </button>

          <button
            type="button"
            onClick={() => handleActionClick('interview')}
            className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-purple-600/20 transition-all cursor-pointer whitespace-nowrap"
            title={t('Planifier une interview', 'Schedule interview')}
          >
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span>+ Interview</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddEmailOpen(true)}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all cursor-pointer whitespace-nowrap"
            title={t('Ajouter un email', 'Add email')}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>+ Email</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddFollowupOpen(true)}
            className="px-3.5 py-2 bg-[#110195] hover:bg-[#1a02d4] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-indigo-900/20 transition-all cursor-pointer whitespace-nowrap"
            title={t('Créer un nouveau suivi', 'Create new follow-up')}
          >
            <Plus className="w-4 h-4 shrink-0 text-[#FC9905]" />
            <span>{t('Nouveau Suivi', 'New Follow-up')}</span>
          </button>
        </div>
      </div>

      {/* Info banner for secondary admin */}
      {!isPrincipal && (
        <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
          <span>
            {t(`Vous ne voyez que les suivis que vous avez créés (${currentEmail || 'votre compte'}).`, `You only see follow-ups you created (${currentEmail || 'your account'}).`)}
          </span>
        </div>
      )}

      {/* Success Toast */}
      {successToast && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center justify-between gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer text-xs"
          >
            {t('Fermer', 'Close')}
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Rechercher par organisation, applicant, username, notes...', 'Search by organization, applicant, username, notes...')}
            className="w-full pl-9 pr-24 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white"
          />
          {searchQuery && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700">
                {filteredFollowups.length}/{followups.length}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer"
                title={t('Effacer la recherche', 'Clear search')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer text-gray-800 dark:text-gray-200"
          >
            <option value="all">{t('Tous les statuts', 'All statuses')}</option>
            <option value="in_progress">{t('En cours', 'In Progress')}</option>
            <option value="completed">{t('Complété', 'Completed')}</option>
            <option value="rejected">{t('Rejeté', 'Rejected')}</option>
            <option value="not_qualified">{t('Non Qualifié', 'Not Qualified')}</option>
          </select>
        </div>
      </div>

      {/* Followup Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-4 w-12 text-center">#</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Organization</th>
                <th className="py-3.5 px-4">Applicant</th>
                <th className="py-3.5 px-4">Username</th>
                <th className="py-3.5 px-4 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-[#110195] dark:text-[#FC9905]" />
                    <span>Assessments</span>
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#110195] dark:text-[#FC9905]" />
                    <span>Interviews</span>
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#110195] dark:text-[#FC9905]" />
                    <span>Emails</span>
                  </div>
                </th>
                <th className="py-3.5 px-4">Created Date</th>
                <th className="py-3.5 px-4 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#FC9905] mb-2" />
                    <span>Loading follow-ups...</span>
                  </td>
                </tr>
              ) : filteredFollowups.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-400">
                    <ClipboardList className="w-8 h-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                    <span>No follow-up records match your criteria.</span>
                  </td>
                </tr>
              ) : (
                filteredFollowups.map((f, idx) => (
                  <tr
                    key={f.id}
                    className="hover:bg-blue-50/40 dark:hover:bg-gray-800/50 transition-colors group"
                  >
                    <td className="py-3.5 px-4 text-center font-mono text-gray-400 text-[11px]">
                      {idx + 1}
                    </td>

                    <td className="py-3.5 px-4">
                      {getStatusBadge(f.status)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                          <Building2 className="w-4 h-4 text-[#FC9905]" />
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                            <span>{f.organization_name}</span>
                            {f.delete_pending && (
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-300 dark:border-orange-800 animate-pulse">
                                Deletion pending
                              </span>
                            )}
                          </div>
                          {f.notes && (
                            <div className="text-[11px] text-gray-400 truncate max-w-xs">
                              {f.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-800 dark:text-gray-200">
                        {f.person_name || '-'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300 font-medium">
                        <div className="w-6 h-6 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-bold text-[#110195] dark:text-[#FC9905]">
                          {(f.user_name || 'A')[0].toUpperCase()}
                        </div>
                        <span>{f.user_name || 'Unassigned'}</span>
                      </div>
                    </td>

                    <td
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemsModal({ followup: f, tab: 'assessments' });
                      }}
                      className="py-3.5 px-4 text-center cursor-pointer hover:bg-purple-50/50 dark:hover:bg-purple-950/20 transition-colors"
                      title="Click to view assessment details"
                    >
                      <div className="inline-flex flex-col items-center gap-0.5">
                        {/* Ratio principal */}
                        <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                          <ClipboardList className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                          <span className={
                            f.assessments_count === 0
                              ? 'text-gray-400'
                              : f.assessments_done === f.assessments_count
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : f.assessments_done === 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }>
                            {f.assessments_count === 0 ? '—' : `${f.assessments_done}/${f.assessments_count}`}
                          </span>
                        </div>
                        {/* Petits indicateurs optionnels */}
                        {(f.assessments_upcoming > 0 || f.assessments_not_completed > 0 || (f.assessments_not_qualified || 0) > 0) && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold">
                            {f.assessments_upcoming > 0 && (
                              <span className="text-orange-600 dark:text-orange-400">
                                {f.assessments_upcoming} up
                              </span>
                            )}
                            {f.assessments_not_completed > 0 && (
                              <span className="text-rose-600 dark:text-rose-400">
                                {f.assessments_not_completed} nc
                              </span>
                            )}
                            {(f.assessments_not_qualified || 0) > 0 && (
                              <span className="text-red-600 dark:text-red-400">
                                {f.assessments_not_qualified} nq
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    <td
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemsModal({ followup: f, tab: 'interviews' });
                      }}
                      className="py-3.5 px-4 text-center cursor-pointer hover:bg-orange-50/50 dark:hover:bg-orange-950/20 transition-colors"
                      title="Click to view interview details"
                    >
                      <div className="inline-flex flex-col items-center gap-0.5">
                        {/* Ratio principal */}
                        <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                          <Video className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                          <span className={
                            f.interviews_count === 0
                              ? 'text-gray-400'
                              : f.interviews_done === f.interviews_count
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : f.interviews_done === 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }>
                            {f.interviews_count === 0 ? '—' : `${f.interviews_done}/${f.interviews_count}`}
                          </span>
                        </div>
                        {/* Petits indicateurs optionnels */}
                        {(f.interviews_upcoming > 0 || f.interviews_not_completed > 0 || (f.interviews_not_qualified || 0) > 0) && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold">
                            {f.interviews_upcoming > 0 && (
                              <span className="text-orange-600 dark:text-orange-400">
                                {f.interviews_upcoming} up
                              </span>
                            )}
                            {f.interviews_not_completed > 0 && (
                              <span className="text-rose-600 dark:text-rose-400">
                                {f.interviews_not_completed} nc
                              </span>
                            )}
                            {(f.interviews_not_qualified || 0) > 0 && (
                              <span className="text-red-600 dark:text-red-400">
                                {f.interviews_not_qualified} nq
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    <td
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemsModal({ followup: f, tab: 'emails' });
                      }}
                      className="py-3.5 px-4 text-center cursor-pointer hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors"
                      title="Click to view email details"
                    >
                      <div className="inline-flex items-center justify-center gap-1.5 font-bold text-blue-600 dark:text-blue-400">
                        <Mail className="w-3.5 h-3.5" />
                        <span>{f.emails_count}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400 text-[11px] whitespace-nowrap">
                      {formatTimestampLocal(f.created_at)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-1">
                        {/* Eye (always visible) */}
                        <button
                          type="button"
                          onClick={() => setSelectedFollowupDetails(f)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-[#110195] dark:hover:text-[#FC9905] hover:bg-[#110195]/10 dark:hover:bg-[#FC9905]/10 transition-colors cursor-pointer"
                          title="View details"
                          aria-label="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Edit — conditioned on isAuthVerified */}
                        {isAuthVerified && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(f)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                            title="Edit"
                            aria-label="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}

                        {/* Delete — principal direct, secondary -> pending */}
                        {isAuthVerified && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(f)}
                            className={`relative inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
                              f.delete_pending
                                ? 'text-orange-500 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100'
                                : 'text-gray-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                            title={
                              f.delete_pending
                                ? 'Deletion pending approval'
                                : isPrincipal
                                  ? 'Delete (direct)'
                                  : 'Request deletion (approval required)'
                            }
                            aria-label="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                            {f.delete_pending && (
                              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-orange-500 rounded-full animate-pulse border-2 border-white dark:border-[#1E293B]" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL : Création Follow-up */}
      {isAddFollowupOpen && (
        <AddFollowupModal
          currentAdminEmail={currentEmail}
          onClose={() => setIsAddFollowupOpen(false)}
          onSuccess={() => {
            setIsAddFollowupOpen(false);
            fetchFollowups();
            setSuccessToast('New follow-up record created successfully!');
            setTimeout(() => setSuccessToast(null), 4000);
          }}
        />
      )}

      {/* MODAL: Edit Follow-up */}
      {editingFollowup && (
        <AddFollowupModal
          initialData={editingFollowup}
          currentAdminEmail={currentEmail}
          onClose={() => setEditingFollowup(null)}
          onSuccess={() => {
            setEditingFollowup(null);
            fetchFollowups();
            setSuccessToast(`Follow-up "${editingFollowup.organization_name}" updated successfully!`);
            setTimeout(() => setSuccessToast(null), 4000);
          }}
        />
      )}

      {isAddAssessmentOpen && (
        <AddAssessmentModal
          currentAdminEmail={currentEmail}
          onClose={() => setIsAddAssessmentOpen(false)}
          onSuccess={() => {
            setIsAddAssessmentOpen(false);
            fetchFollowups();
            setSuccessToast('Assessment scheduled successfully!');
            setTimeout(() => setSuccessToast(null), 4000);
          }}
        />
      )}

      {isAddInterviewOpen && (
        <AddInterviewModal
          currentAdminEmail={currentEmail}
          onClose={() => setIsAddInterviewOpen(false)}
          onSuccess={() => {
            setIsAddInterviewOpen(false);
            fetchFollowups();
            setSuccessToast('Interview scheduled successfully!');
            setTimeout(() => setSuccessToast(null), 4000);
          }}
        />
      )}

      {selectedFollowupDetails && (
        <FollowupDetailsModal
          followup={selectedFollowupDetails}
          onClose={() => {
            setSelectedFollowupDetails(null);
            fetchFollowups();
          }}
        />
      )}

      {/* MODAL: Confirm Delete / Request / Approval */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                deleteConfirm.action === 'reject'
                  ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              }`}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  {deleteConfirm.action === 'direct' && 'Delete this follow-up?'}
                  {deleteConfirm.action === 'request' && 'Request deletion?'}
                  {deleteConfirm.action === 'approve' && 'Approve deletion?'}
                  {deleteConfirm.action === 'reject' && 'Reject deletion request?'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Organization: <strong>{deleteConfirm.followup.organization_name}</strong>
                  {deleteConfirm.action === 'request' && (
                    <>
                      <br />
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        A principal administrator must approve this deletion.
                      </span>
                    </>
                  )}
                  {deleteConfirm.action === 'approve' && (
                    <>
                      <br />
                      <span>
                        Requested by: <strong>{deleteConfirm.followup.delete_requested_by || 'Admin'}</strong>
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>

              {deleteConfirm.action === 'approve' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteAction('reject')}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-xs font-bold cursor-pointer transition-colors"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteAction('approve')}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer flex items-center gap-2 shadow-md transition-all"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Approve & Delete</span>
                  </button>
                </>
              )}

              {deleteConfirm.action !== 'approve' && (
                <button
                  type="button"
                  onClick={() => handleConfirmDeleteAction()}
                  disabled={saving}
                  className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer flex items-center gap-2 shadow-md transition-all ${
                    deleteConfirm.action === 'reject' ? 'bg-gray-600 hover:bg-gray-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isAddEmailOpen && (
        <AddEmailModal
          currentAdminEmail={currentEmail}
          onClose={() => setIsAddEmailOpen(false)}
          onSuccess={() => {
            setIsAddEmailOpen(false);
            fetchFollowups();
            setSuccessToast('Email added successfully!');
            setTimeout(() => setSuccessToast(null), 4000);
          }}
        />
      )}

      {selectedItemsModal && (
        <FollowupItemsDetailsModal
          followup={selectedItemsModal.followup}
          initialTab={selectedItemsModal.tab}
          onClose={() => setSelectedItemsModal(null)}
        />
      )}
    </div>
  );
}