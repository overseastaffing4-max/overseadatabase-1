// src/components/admin/followup/AddInterviewModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Video, Loader2, AlertCircle, Calendar, Clock,
  Link as LinkIcon, Phone, Bell, Search, ChevronDown, Check,
  Building2, UserRound, CircleCheck, CircleX, User, XCircle,
} from 'lucide-react';
import { followupService, FollowupWithStats, Interview } from '../../../services/followupService';
import { followupUsersService, FollowupApplicant } from '../../../services/followupUsersService';
import { toInputDate, toInputTime } from '../../../utils/dateUtils';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface AddInterviewModalProps {
  followupId?: string;
  organizationName?: string;
  onClose: () => void;
  onSuccess: () => void;
  pendingMode?: boolean;
  onPendingSave?: (data: Partial<Interview>) => void;
  initialInterview?: Interview | null;
  currentAdminEmail?: string;
}

type InterviewStatus = 'upcoming' | 'not_completed' | 'done';

export function AddInterviewModal({
  followupId: initialFollowupId,
  organizationName: initialOrgName,
  onClose,
  onSuccess,
  pendingMode,
  onPendingSave,
  initialInterview,
  currentAdminEmail,
}: AddInterviewModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  // ============================================================
  // ============================================================
  // ÉTATS
  // ============================================================
  const [followups, setFollowups] = useState<FollowupWithStats[]>([]);
  const [loadingFollowups, setLoadingFollowups] = useState(true);

  // Sélection du follow-up
  const [selectedFollowupId, setSelectedFollowupId] = useState<string>(
    initialInterview?.followup_id || initialFollowupId || ''
  );
  const [selectedOrgName, setSelectedOrgName] = useState<string>(initialOrgName || '');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Champs du formulaire
  const [interviewDate, setInterviewDate] = useState(toInputDate(initialInterview?.interview_date));
  const [interviewTime, setInterviewTime] = useState(toInputTime(initialInterview?.interview_time));
  const [interviewPerson, setInterviewPerson] = useState(initialInterview?.interview_person || '');
  const [applicants, setApplicants] = useState<FollowupApplicant[]>([]);
  const [loadingApplicants, setLoadingApplicants] = useState(true);
  const [hasLink, setHasLink] = useState<boolean>(
    initialInterview?.has_link !== undefined ? initialInterview.has_link : true
  );
  const [hasPhone, setHasPhone] = useState<boolean>(
    initialInterview?.has_phone !== undefined ? initialInterview.has_phone : false
  );
  const [interviewLink, setInterviewLink] = useState(initialInterview?.interview_link || '');
  const [interviewPhone, setInterviewPhone] = useState(initialInterview?.interview_phone || '');
  const [phoneStatus, setPhoneStatus] = useState<'dismissed' | 'didnt_call' | 'call_completed' | null>(
    initialInterview?.phone_status || null
  );
  const [phoneComment, setPhoneComment] = useState(initialInterview?.phone_comment || '');
  const [interviewComment, setInterviewComment] = useState(initialInterview?.interview_comment || '');
  const [interviewStatus, setInterviewStatus] = useState<InterviewStatus>(
    (initialInterview?.interview_status as InterviewStatus) || 'upcoming'
  );
  const [alertEnabled, setAlertEnabled] = useState(
    initialInterview?.alert_enabled !== undefined ? initialInterview.alert_enabled : true
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Charger les applicants (personnes pour l'interview)
  useEffect(() => {
    const loadApplicants = async () => {
      setLoadingApplicants(true);
      try {
        const apps = await followupUsersService.getAllApplicants(true);
        setApplicants(apps);
      } catch (err) {
        console.warn('Erreur chargement applicants:', err);
      } finally {
        setLoadingApplicants(false);
      }
    };
    loadApplicants();
  }, []);

  // ============================================================
  // ✅ LOGIQUE : Alert auto selon le statut
  // - upcoming → alert ON + enabled
  // - not_completed / done → alert OFF + disabled
  // ============================================================
  useEffect(() => {
    if (interviewStatus === 'upcoming') {
      setAlertEnabled(true);
    } else {
      setAlertEnabled(false);
    }
  }, [interviewStatus]);

  // ============================================================
  // CHARGER LES FOLLOW-UPS (tous statuts autorisés)
  // ============================================================
  useEffect(() => {
    if (pendingMode) {
      setLoadingFollowups(false);
      return;
    }

    const fetchFollowups = async () => {
      setLoadingFollowups(true);
      try {
        const all = await followupService.getAllFollowupsWithStats();
        setFollowups(all);

        if (initialFollowupId) {
          const found = all.find((f) => f.id === initialFollowupId);
          if (found) {
            setSelectedFollowupId(found.id);
            setSelectedOrgName(found.organization_name);
          } else {
            setSelectedFollowupId('');
          }
        } else if (all.length === 1) {
          setSelectedFollowupId(all[0].id);
          setSelectedOrgName(all[0].organization_name);
        }
      } catch (err) {
        console.error('Erreur chargement follow-ups:', err);
      } finally {
        setLoadingFollowups(false);
      }
    };
    fetchFollowups();
  }, [initialFollowupId, pendingMode]);

  // ============================================================
  // FERMER LE DROPDOWN AU CLIC EXTÉRIEUR
  // ============================================================
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ============================================================
  // ESCAPE + LOCK BODY SCROLL
  // ============================================================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDropdownOpen) {
          setIsDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, isDropdownOpen]);

  // ============================================================
  // FILTRER LA LISTE
  // ============================================================
  const filteredFollowups = followups.filter((f) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (f.organization_name || '').toLowerCase().includes(q) ||
      (f.person_name || '').toLowerCase().includes(q) ||
      (f.user_name || '').toLowerCase().includes(q)
    );
  });

  const selectedFollowup = followups.find((f) => f.id === selectedFollowupId);

  // ============================================================
  // SUBMIT
  // ============================================================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!hasLink && !hasPhone) {
      setError(t('Veuillez sélectionner au moins une méthode de contact (Lien et/ou Téléphone).', 'Please select at least one contact method (Link and/or Phone).'));
      return;
    }
    if (hasLink && !interviewLink.trim()) {
      setError(t('Veuillez entrer le lien de l’interview.', 'Please enter the interview link.'));
      return;
    }
    if (hasPhone && !interviewPhone.trim()) {
      setError(t('Veuillez entrer le numéro de téléphone.', 'Please enter the phone number.'));
      return;
    }

    const interviewPayload: Partial<Interview> = {
      interview_date: interviewDate || null,
      interview_time: interviewTime || null,
      interview_person: interviewPerson.trim() || null,
      has_link: hasLink,
      has_phone: hasPhone,
      interview_link: hasLink ? interviewLink.trim() || null : null,
      interview_phone: hasPhone ? interviewPhone.trim() || null : null,
      phone_status: hasPhone ? phoneStatus : null,
      phone_comment: hasPhone ? phoneComment.trim() || null : null,
      interview_comment: interviewComment.trim() || null,
      interview_status: interviewStatus,
      alert_enabled: alertEnabled,
    };

    if (pendingMode) {
      onPendingSave?.(interviewPayload);
      onSuccess();
      return;
    }

    // ✅ MODE EDITION : mise à jour de l'interview existante
    if (initialInterview && initialInterview.id) {
      setLoading(true);
      try {
        await followupService.updateInterview(initialInterview.id, interviewPayload, currentAdminEmail);
        onSuccess();
      } catch (err: any) {
        console.error(err);
        setError("Error updating interview.");
        setLoading(false);
      }
      return;
    }

    if (!selectedFollowupId) {
      setError('Please select a follow-up.');
      return;
    }

    setLoading(true);

    try {
      await followupService.createInterview({
        ...interviewPayload,
        followup_id: selectedFollowupId,
      }, currentAdminEmail);
      onSuccess();
    } catch (err: any) {
      console.error(err);
      setError("Error saving interview.");
      setLoading(false);
    }
  };

  // ============================================================
  // HELPERS
  // ============================================================
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'in_progress': return 'bg-blue-500';
      case 'completed': return 'bg-emerald-500';
      case 'rejected': return 'bg-rose-500';
      default: return 'bg-gray-400';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      case 'rejected': return 'Rejected';
      default: return status;
    }
  };

  // ============================================================
  // RENDER
  // ============================================================
  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 overflow-hidden">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose} />

      <div
        className="relative w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="shrink-0 bg-white dark:bg-[#111827] border-b border-[#110195]/15 dark:border-gray-800">
          <div className="relative">
            <img
              src="/header.png"
              alt="Header Banner"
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
          <div className="px-6 py-3 bg-[#110195]/[0.04] dark:bg-gray-800/40 border-t border-[#FC9905]/20">
            <div className="flex items-center gap-2">
              <Video className="w-5 h-5 text-[#FC9905]" />
              <h2 className="text-lg font-bold text-[#110195] dark:text-white">
                {initialInterview ? "Edit Interview" : "Schedule Interview"}
              </h2>
            </div>
            {selectedOrgName && (
              <p className="text-xs text-gray-500 mt-0.5 ml-7">{selectedOrgName}</p>
            )}
          </div>
        </div>

        {/* FORM */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">

          {/* ============================================================
              1. DROPDOWN SEARCHABLE : CHOISIR LE FOLLOW-UP
          ============================================================ */}
          {!pendingMode && !initialInterview && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Target Follow-up <span className="text-[#FC9905]">*</span>
              </label>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  disabled={loadingFollowups}
                  className="w-full flex items-center gap-2 px-3 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] disabled:opacity-50 cursor-pointer text-left"
                >
                  {loadingFollowups ? (
                    <>
                      <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
                      <span className="text-gray-400">Loading...</span>
                    </>
                  ) : selectedFollowup ? (
                    <>
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-[#FC9905]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {selectedFollowup.organization_name}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                          <UserRound className="w-3 h-3 shrink-0" />
                          {selectedFollowup.user_name || 'Unassigned'}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${getStatusColor(selectedFollowup.status)}`}
                      >
                        {getStatusLabel(selectedFollowup.status)}
                      </span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-400 flex-1">Select a follow-up...</span>
                    </>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="p-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search by organization, username..."
                          autoFocus
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-lg outline-none focus:ring-2 focus:ring-[#FC9905]"
                        />
                      </div>
                    </div>

                    <div className="max-h-64 overflow-y-auto py-1">
                      {filteredFollowups.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs text-gray-400">
                          <AlertCircle className="w-6 h-6 mx-auto mb-2 text-gray-300" />
                          {followups.length === 0
                            ? 'No pending or ongoing follow-ups.'
                            : 'No results found.'}
                        </div>
                      ) : (
                        filteredFollowups.map((f) => {
                          const isSelected = f.id === selectedFollowupId;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => {
                                setSelectedFollowupId(f.id);
                                setSelectedOrgName(f.organization_name);
                                setIsDropdownOpen(false);
                                setSearchQuery('');
                              }}
                              className={`w-full text-left px-3 py-2.5 flex items-center gap-2 hover:bg-[#FC9905]/10 transition-colors cursor-pointer ${
                                isSelected ? 'bg-[#FC9905]/15' : ''
                              }`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shrink-0">
                                <Building2 className="w-4 h-4 text-[#FC9905]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                  {f.organization_name}
                                </div>
                                <div className="text-[11px] text-gray-500 truncate flex items-center gap-1.5">
                                  <UserRound className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{f.user_name || 'Unassigned'}</span>
                                  <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${getStatusColor(f.status)}`} />
                                  <span className="text-[10px] shrink-0">{getStatusLabel(f.status)}</span>
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-[#FC9905] shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                All follow-ups are displayed, regardless of status.
              </p>
            </div>
          )}

          {(pendingMode || initialInterview) && (initialOrgName || selectedOrgName) && (
            <div className="p-3.5 bg-gradient-to-br from-amber-500/10 via-amber-50 to-amber-500/5 dark:from-amber-950/40 dark:via-gray-900/60 dark:to-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shrink-0 shadow-sm text-white">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">Target Organization</div>
                <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {initialOrgName || selectedOrgName}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
              ✅ INFO CARD — Organisation + Username (AU-DESSUS du statut)
          ============================================================ */}
          {selectedFollowup && (
            <div className="p-3.5 bg-gradient-to-br from-[#110195]/5 via-blue-50 to-[#FC9905]/10 dark:from-blue-950/30 dark:via-gray-900/60 dark:to-amber-950/20 border border-[#110195]/20 dark:border-[#FC9905]/30 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shrink-0 shadow-sm">
                  <Building2 className="w-5 h-5 text-[#FC9905]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-[#110195] dark:text-white truncate">
                    {selectedFollowup.organization_name}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mt-0.5 truncate">
                    <UserRound className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-medium">
                      {selectedFollowup.user_name || 'Unassigned'}
                    </span>
                  </div>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold text-white ${getStatusColor(selectedFollowup.status)}`}
                >
                  {getStatusLabel(selectedFollowup.status)}
                </span>
              </div>
            </div>
          )}

          {/* ============================================================
              ✅ STATUT — 3 BOUTONS (Pending / Not Completed / Completed)
          ============================================================ */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              {t("Statut de l'Interview", 'Interview Status')} <span className="text-[#FC9905]">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-gray-100 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
              {/* Pending = upcoming */}
              <button
                type="button"
                onClick={() => setInterviewStatus('upcoming')}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  interviewStatus === 'upcoming'
                    ? 'bg-white dark:bg-gray-700 text-amber-700 dark:text-amber-300 shadow-sm border border-amber-500/40'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{t('En attente', 'Pending')}</span>
              </button>

              {/* Not Completed */}
              <button
                type="button"
                onClick={() => setInterviewStatus('not_completed')}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  interviewStatus === 'not_completed'
                    ? 'bg-white dark:bg-gray-700 text-rose-700 dark:text-rose-300 shadow-sm border border-rose-500/40'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                <CircleX className="w-4 h-4" />
                <span>{t('Non terminé', 'Not Completed')}</span>
              </button>

              {/* Completed = done */}
              <button
                type="button"
                onClick={() => setInterviewStatus('done')}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  interviewStatus === 'done'
                    ? 'bg-white dark:bg-gray-700 text-emerald-700 dark:text-emerald-300 shadow-sm border border-emerald-500/40'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                <CircleCheck className="w-4 h-4" />
                <span>{t('Complété', 'Completed')}</span>
              </button>
            </div>
          </div>

          {/* ============================================================
              INTERVIEW PERSON (Applicant)
          ============================================================ */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Interview Person <span className="text-gray-400 font-normal lowercase">(optional)</span>
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
              <select
                value={interviewPerson}
                onChange={(e) => setInterviewPerson(e.target.value)}
                disabled={loadingApplicants}
                className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer appearance-none disabled:opacity-50"
              >
                <option value="">— Select a person —</option>
                {applicants.map((app) => (
                  <option key={app.id} value={app.applicant_name}>
                    {app.applicant_name}
                  </option>
                ))}
                {interviewPerson && !applicants.some((a) => a.applicant_name === interviewPerson) && (
                  <option value={interviewPerson}>{interviewPerson} (former)</option>
                )}
              </select>
              <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* ============================================================
              DATE + HEURE
          ============================================================ */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Date</label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                <input
                  type="date"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full pl-10 pr-3 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Time</label>
              <div className="relative">
                <Clock className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                <input
                  type="time"
                  value={interviewTime}
                  onChange={(e) => setInterviewTime(e.target.value)}
                  className="w-full pl-10 pr-3 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>
            </div>
          </div>

          {/* ============================================================
              ✅ ALERT CHECKBOX — SOUS LA DATE
              - Désactivé si not_completed/done
              - Activé si upcoming
          ============================================================ */}
          <div
            className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
              interviewStatus === 'upcoming'
                ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700'
                : 'bg-gray-100/60 dark:bg-gray-900/40 border-gray-200/60 dark:border-gray-800/60 opacity-60'
            }`}
          >
            <Bell
              className={`w-5 h-5 shrink-0 transition-colors ${
                alertEnabled ? 'text-[#FC9905]' : 'text-gray-400'
              }`}
            />
            <div className="flex-1">
              <label
                htmlFor="alertToggleInt"
                className={`text-sm font-semibold ${
                  interviewStatus === 'upcoming'
                    ? 'text-gray-800 dark:text-gray-200 cursor-pointer'
                    : 'text-gray-500 dark:text-gray-500'
                }`}
              >
                Enable today's alert
              </label>
              <p className="text-xs text-gray-500">
                {interviewStatus === 'upcoming'
                  ? 'Show reminder if scheduled today'
                  : 'Alert disabled (status completed)'}
              </p>
            </div>
            <input
              id="alertToggleInt"
              type="checkbox"
              checked={alertEnabled}
              disabled={interviewStatus !== 'upcoming'}
              onChange={(e) => setAlertEnabled(e.target.checked)}
              className="w-5 h-5 accent-[#FC9905] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          {/* ============================================================
              LIEN & TELEPHONE (2 CHECKBOXES INDÉPENDANTES)
          ============================================================ */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              {t('Méthodes de contact', 'Contact Methods')} <span className="text-[#FC9905]">*</span>
            </label>
            <div className="space-y-3">
              {/* Checkbox Link */}
              <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-sm text-gray-800 dark:text-gray-200">
                  <input
                    type="checkbox"
                    checked={hasLink}
                    onChange={(e) => setHasLink(e.target.checked)}
                    className="w-4 h-4 accent-[#FC9905]"
                  />
                  <LinkIcon className="w-4 h-4 text-blue-600" />
                  <span>{t('Lien interview (Zoom, Teams, etc.)', 'Link interview (Zoom, Teams, etc.)')}</span>
                </label>
                {hasLink && (
                  <div className="relative pt-1">
                    <LinkIcon className="absolute left-3.5 top-[19px] w-4 h-4 text-gray-400" />
                    <input
                      type="url"
                      value={interviewLink}
                      onChange={(e) => setInterviewLink(e.target.value)}
                      placeholder="https://zoom.us/..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                    />
                  </div>
                )}
              </div>

              {/* Checkbox Phone */}
              <div className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-sm text-gray-800 dark:text-gray-200">
                  <input
                    type="checkbox"
                    checked={hasPhone}
                    onChange={(e) => setHasPhone(e.target.checked)}
                    className="w-4 h-4 accent-[#FC9905]"
                  />
                  <Phone className="w-4 h-4 text-emerald-600" />
                  <span>{t('Appel téléphonique', 'Phone call')}</span>
                </label>
                {hasPhone && (
                  <div className="space-y-2.5 pt-1">
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                      <input
                        type="tel"
                        value={interviewPhone}
                        onChange={(e) => setInterviewPhone(e.target.value)}
                        placeholder="+1 555 123 4567"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      <select
                        value={phoneStatus || ''}
                        onChange={(e) => setPhoneStatus((e.target.value || null) as any)}
                        className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
                      >
                        <option value="">{t('— Statut de l’appel —', '— Call Status —')}</option>
                        <option value="call_completed">{t('Call Completed (Appel complété)', 'Call Completed')}</option>
                        <option value="didnt_call">{t("Didn't Call (Pas appelé)", "Didn't Call")}</option>
                        <option value="dismissed">{t('Dismissed (Ignoré)', 'Dismissed')}</option>
                      </select>
                      <textarea
                        value={phoneComment}
                        onChange={(e) => setPhoneComment(e.target.value)}
                        rows={2}
                        placeholder={t('Commentaire sur l’appel...', 'Phone call comment...')}
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ============================================================
              COMMENTAIRE
          ============================================================ */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Comments</label>
            <textarea
              value={interviewComment}
              onChange={(e) => setInterviewComment(e.target.value)}
              rows={3}
              placeholder="Interview details..."
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
            />
          </div>

          {/* ERREUR */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ACTIONS */}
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
              disabled={loading || (!pendingMode && !initialInterview && !selectedFollowupId)}
              className="flex items-center gap-2 px-6 py-3 bg-[#FC9905] text-white font-bold rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {initialInterview ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default AddInterviewModal;