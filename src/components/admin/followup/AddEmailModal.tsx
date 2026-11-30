// src/components/admin/followup/AddEmailModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Mail, Loader2, AlertCircle, Calendar,
  Search, ChevronDown, Check, Building2, UserRound,
  Type, AtSign, User,
} from 'lucide-react';
import { followupService, FollowupWithStats, Email } from '../../../services/followupService';
import { toInputDate } from '../../../utils/dateUtils';
import { FOLLOWUP_USERNAMES } from './AddFollowupModal';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface AddEmailModalProps {
  followupId?: string;
  organizationName?: string;
  onClose: () => void;
  onSuccess: () => void;
  pendingMode?: boolean;
  onPendingSave?: (data: Partial<Email>) => void;
  initialEmail?: Email | null;
  currentAdminEmail?: string;
}

export function AddEmailModal({
  followupId: initialFollowupId,
  organizationName: initialOrgName,
  onClose,
  onSuccess,
  pendingMode,
  onPendingSave,
  initialEmail,
  currentAdminEmail,
}: AddEmailModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  // ============================================================
  // ÉTATS
  // ============================================================
  const [followups, setFollowups] = useState<FollowupWithStats[]>([]);
  const [loadingFollowups, setLoadingFollowups] = useState(true);

  // Sélection du follow-up
  const [selectedFollowupId, setSelectedFollowupId] = useState<string>(
    initialEmail?.followup_id || initialFollowupId || ''
  );
  const [selectedOrgName, setSelectedOrgName] = useState<string>(initialOrgName || '');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Champs du formulaire
  const [name, setName] = useState(initialEmail?.name || '');
  const [content, setContent] = useState(initialEmail?.content || '');
  const [emailAddress, setEmailAddress] = useState(initialEmail?.email_address || '');
  const [emailDate, setEmailDate] = useState(toInputDate(initialEmail?.email_date));
  const [username, setUsername] = useState(initialEmail?.username || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ============================================================
  // CHARGER LES FOLLOW-UPS (tous statuts acceptés)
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
  // CLIC EXTÉRIEUR + ESCAPE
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDropdownOpen) setIsDropdownOpen(false);
        else onClose();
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
  // FILTRER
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

    // Mode pending
    if (pendingMode) {
      const pendingData: Partial<Email> = {
        name: name.trim() || null,
        content: content.trim() || null,
        email_address: emailAddress.trim() || null,
        email_date: emailDate || null,
        username: username.trim() || null,
      };
      onPendingSave?.(pendingData);
      onSuccess();
      return;
    }

    // Mode édition
    if (initialEmail && initialEmail.id) {
      setLoading(true);
      try {
        await followupService.updateEmail(initialEmail.id, {
          name: name.trim() || null,
          content: content.trim() || null,
          email_address: emailAddress.trim() || null,
          email_date: emailDate || null,
          username: username.trim() || null,
        }, currentAdminEmail);
        onSuccess();
      } catch (err: any) {
        console.error(err);
        setError("Error updating email.");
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
      await followupService.createEmail({
        followup_id: selectedFollowupId,
        name: name.trim() || null,
        content: content.trim() || null,
        email_address: emailAddress.trim() || null,
        email_date: emailDate || null,
        username: username.trim() || null,
      }, currentAdminEmail);
      onSuccess();
    } catch (err: any) {
      console.error(err);
      setError("Error saving email.");
      setLoading(false);
    }
  };

  // ============================================================
  // HELPERS
  // ============================================================
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_progress': return 'bg-blue-500';
      case 'completed': return 'bg-emerald-500';
      case 'rejected': return 'bg-rose-500';
      default: return 'bg-gray-400';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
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
            <img src="/header.png" alt="Header" draggable={false} className="block w-full h-[85px] object-contain bg-white dark:bg-[#111827]" />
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
              <Mail className="w-5 h-5 text-[#FC9905]" />
              <h2 className="text-lg font-bold text-[#110195] dark:text-white">
                {initialEmail ? "Edit Email" : "New Email"}
              </h2>
            </div>
            {selectedOrgName && (
              <p className="text-xs text-gray-500 mt-0.5 ml-7">{selectedOrgName}</p>
            )}
          </div>
        </div>

        {/* FORM */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">

          {/* DROPDOWN FOLLOW-UP (création uniquement) */}
          {!pendingMode && !initialEmail && (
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
                        <div className="text-sm font-semibold truncate">{selectedFollowup.organization_name}</div>
                        <div className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                          <UserRound className="w-3 h-3 shrink-0" />
                          {selectedFollowup.user_name || 'Unassigned'}
                        </div>
                      </div>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${getStatusColor(selectedFollowup.status)}`}>
                        {getStatusLabel(selectedFollowup.status)}
                      </span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-400 flex-1">Select a follow-up...</span>
                    </>
                  )}
                  <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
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
                          placeholder="Search..."
                          autoFocus
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-lg outline-none focus:ring-2 focus:ring-[#FC9905]"
                        />
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto py-1">
                      {filteredFollowups.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs text-gray-400">
                          <AlertCircle className="w-6 h-6 mx-auto mb-2 text-gray-300" />
                          No results found.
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
                              className={`w-full text-left px-3 py-2.5 flex items-center gap-2 hover:bg-[#FC9905]/10 transition-colors cursor-pointer ${isSelected ? 'bg-[#FC9905]/15' : ''}`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shrink-0">
                                <Building2 className="w-4 h-4 text-[#FC9905]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">{f.organization_name}</div>
                                <div className="text-[11px] text-gray-500 truncate flex items-center gap-1.5">
                                  <UserRound className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{f.user_name || 'Unassigned'}</span>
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
              <p className="text-[11px] text-gray-400 mt-1">All follow-ups are displayed, regardless of status.</p>
            </div>
          )}

          {/* Pending mode : afficher org name */}
          {pendingMode && (initialOrgName || selectedOrgName) && (
            <div className="p-3.5 bg-gradient-to-br from-blue-500/10 via-blue-50 to-blue-500/5 border border-blue-200 rounded-xl flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center text-white">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-blue-600 font-medium">Target Organization</div>
                <div className="text-sm font-bold text-gray-900 dark:text-white truncate">{initialOrgName || selectedOrgName}</div>
              </div>
            </div>
          )}

          {/* Info card (création avec followup sélectionné) */}
          {!pendingMode && !initialEmail && selectedFollowup && (
            <div className="p-3.5 bg-gradient-to-br from-[#110195]/5 to-[#FC9905]/10 border border-[#110195]/20 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-[#FC9905]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-[#110195] dark:text-white truncate">{selectedFollowup.organization_name}</div>
                  <div className="text-xs text-gray-600 flex items-center gap-1.5 mt-0.5 truncate">
                    <UserRound className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-medium">{selectedFollowup.user_name || 'Unassigned'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Name 
            </label>
            <div className="relative">
              <Type className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mr John / Hp one "
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {/* Email address */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Email Address
            </label>
            <div className="relative">
              <AtSign className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="example@domain.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {/* Date */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Email Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="date"
                value={emailDate}
                onChange={(e) => setEmailDate(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          {/* Username — SELECT avec FOLLOWUP_USERNAMES */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
              <select
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer appearance-none"
              >
                <option value="">— Select a username —</option>
                {FOLLOWUP_USERNAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                {username && !FOLLOWUP_USERNAMES.includes(username as any) && (
                  <option value={username}>{username} (former)</option>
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

          {/* Content */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Content
            </label>
            <div className="relative">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                placeholder="Email body..."
                className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905] resize-none"
              />
            </div>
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
              disabled={loading || (!pendingMode && !initialEmail && !selectedFollowupId)}
              className="flex items-center gap-2 px-6 py-3 bg-[#FC9905] text-white font-bold rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {initialEmail ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default AddEmailModal;
