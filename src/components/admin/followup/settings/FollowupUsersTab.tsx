// src/components/admin/followup/settings/FollowupUsersTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, UserCheck, Plus, Search, RefreshCw, CheckCircle, AlertCircle, X,
  Mail, Pencil, Trash2, ToggleLeft, ToggleRight, UserRound, ShieldAlert,
} from 'lucide-react';
import {
  followupUsersService,
  FollowupApplicant,
  FollowupUsername,
} from '../../../../services/followupUsersService';
import { adminService } from '../../../../services/adminService';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';

interface FollowupUsersTabProps {
  adminEmail?: string;
}

export default function FollowupUsersTab({ adminEmail }: FollowupUsersTabProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  // Stats & States
  const [applicants, setApplicants] = useState<FollowupApplicant[]>([]);
  const [usernames, setUsernames] = useState<FollowupUsername[]>([]);
  const [loading, setLoading] = useState(true);

  // Search filters
  const [searchApplicant, setSearchApplicant] = useState('');
  const [searchUsername, setSearchUsername] = useState('');

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Applicant Modal
  const [isApplicantModalOpen, setIsApplicantModalOpen] = useState(false);
  const [editingApplicant, setEditingApplicant] = useState<FollowupApplicant | null>(null);
  const [applicantEmailInput, setApplicantEmailInput] = useState('');
  const [applicantNameInput, setApplicantNameInput] = useState('');
  const [applicantActiveInput, setApplicantActiveInput] = useState(true);

  // Username Modal
  const [isUsernameModalOpen, setIsUsernameModalOpen] = useState(false);
  const [editingUsername, setEditingUsername] = useState<FollowupUsername | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [usernameActiveInput, setUsernameActiveInput] = useState(true);

  // Processing state
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Delete confirmations
  const [deleteApplicantTarget, setDeleteApplicantTarget] = useState<FollowupApplicant | null>(null);
  const [deleteUsernameTarget, setDeleteUsernameTarget] = useState<FollowupUsername | null>(null);

  // ============================================================
  // 🔍 DETECTION DU ROLE PRINCIPAL ADMIN
  // ============================================================
  const emailFromProp = (adminEmail || '').trim().toLowerCase();

  const emailFromSession = (() => {
    try {
      const raw =
        sessionStorage.getItem('followup_settings_session') ||
        sessionStorage.getItem('super_admin_session') ||
        sessionStorage.getItem('project_session');
      if (!raw) return '';
      const parsed = JSON.parse(raw);
      return String(parsed.nameUser || parsed.email || '').trim().toLowerCase();
    } catch {
      return '';
    }
  })();

  const currentEmail = emailFromProp || emailFromSession;

  const currentRole = (() => {
    try {
      const raw =
        sessionStorage.getItem('followup_settings_session') ||
        sessionStorage.getItem('super_admin_session') ||
        sessionStorage.getItem('project_session');
      if (raw) {
        const p = JSON.parse(raw);
        return String(p.role || '').toLowerCase().trim();
      }
    } catch {}
    return 'secondary';
  })();

  const PRINCIPAL_ROLES = ['principal', 'superadmin', 'super admin', 'supreme admin', 'supreme'];
  const PRINCIPAL_EMAILS = [
    'mikethompson@overseastaffingsolutions.com',
    'rodney@overseastaffingsolutions.com',
  ];

  const isPrincipalAdmin =
    !currentEmail ||
    PRINCIPAL_EMAILS.includes(currentEmail) ||
    PRINCIPAL_ROLES.includes(currentRole) ||
    sessionStorage.getItem('followup_settings_authenticated') === 'true';

  const showToast = (type: 'success' | 'error', message: string) => {
    setToastMessage({ type, message });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // ============================================================
  // CHARGEMENT DES DONNÉES
  // ============================================================
  const fetchData = async () => {
    setLoading(true);
    try {
      const [apps, users] = await Promise.all([
        followupUsersService.getAllApplicants(),
        followupUsersService.getAllUsernames(),
      ]);
      setApplicants(apps);
      setUsernames(users);
    } catch (err: any) {
      showToast('error', err.message || 'Error loading data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered lists
  const filteredApplicants = useMemo(() => {
    const q = searchApplicant.toLowerCase().trim();
    if (!q) return applicants;
    return applicants.filter(
      a =>
        a.email.toLowerCase().includes(q) ||
        a.applicant_name.toLowerCase().includes(q)
    );
  }, [applicants, searchApplicant]);

  const filteredUsernames = useMemo(() => {
    const q = searchUsername.toLowerCase().trim();
    if (!q) return usernames;
    return usernames.filter(u => u.username.toLowerCase().includes(q));
  }, [usernames, searchUsername]);

  // ============================================================
  // ACTIONS APPLICANTS
  // ============================================================
  const handleOpenApplicantModal = (target?: FollowupApplicant) => {
    setFormError('');
    if (target) {
      setEditingApplicant(target);
      setApplicantEmailInput(target.email);
      setApplicantNameInput(target.applicant_name);
      setApplicantActiveInput(target.is_active);
    } else {
      setEditingApplicant(null);
      setApplicantEmailInput('');
      setApplicantNameInput('');
      setApplicantActiveInput(true);
    }
    setIsApplicantModalOpen(true);
  };

  const handleSaveApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!applicantEmailInput.trim() || !applicantEmailInput.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!applicantNameInput.trim()) {
      setFormError('Please enter the applicant name.');
      return;
    }

    setSaving(true);
    try {
      if (editingApplicant) {
        await followupUsersService.updateApplicant(editingApplicant.id, {
          email: applicantEmailInput.trim().toLowerCase(),
          applicant_name: applicantNameInput.trim(),
          is_active: applicantActiveInput,
        });
        showToast('success', `Applicant ${applicantNameInput} updated successfully.`);
      } else {
        await followupUsersService.createApplicant(
          applicantEmailInput.trim().toLowerCase(),
          applicantNameInput.trim()
        );
        showToast('success', `Applicant ${applicantNameInput} added successfully.`);
      }
      setIsApplicantModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFormError(err.message || 'Error while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApplicantStatus = async (item: FollowupApplicant) => {
    if (!isPrincipalAdmin) return;
    try {
      await followupUsersService.updateApplicant(item.id, { is_active: !item.is_active });
      showToast('success', `Status of ${item.applicant_name} updated.`);
      fetchData();
    } catch (err: any) {
      showToast('error', err.message || 'Unable to update status.');
    }
  };

  const handleDeleteApplicant = async () => {
    if (!deleteApplicantTarget || !isPrincipalAdmin) return;
    setSaving(true);
    try {
      await followupUsersService.deleteApplicant(deleteApplicantTarget.id);
      showToast('success', `Applicant ${deleteApplicantTarget.applicant_name} deleted.`);
      setDeleteApplicantTarget(null);
      fetchData();
    } catch (err: any) {
      showToast('error', err.message || 'Unable to delete.');
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // ACTIONS USERNAMES
  // ============================================================
  const handleOpenUsernameModal = (target?: FollowupUsername) => {
    setFormError('');
    if (target) {
      setEditingUsername(target);
      setUsernameInput(target.username);
      setUsernameActiveInput(target.is_active);
    } else {
      setEditingUsername(null);
      setUsernameInput('');
      setUsernameActiveInput(true);
    }
    setIsUsernameModalOpen(true);
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!usernameInput.trim()) {
      setFormError('Please enter a username.');
      return;
    }

    setSaving(true);
    try {
      if (editingUsername) {
        await followupUsersService.updateUsername(editingUsername.id, {
          username: usernameInput.trim(),
          is_active: usernameActiveInput,
        });
        showToast('success', `Username ${usernameInput} updated.`);
      } else {
        await followupUsersService.createUsername(usernameInput.trim());
        showToast('success', `Username ${usernameInput} added.`);
      }
      setIsUsernameModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFormError(err.message || 'Error while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUsernameStatus = async (item: FollowupUsername) => {
    if (!isPrincipalAdmin) return;
    try {
      await followupUsersService.updateUsername(item.id, { is_active: !item.is_active });
      showToast('success', `Status of ${item.username} updated.`);
      fetchData();
    } catch (err: any) {
      showToast('error', err.message || 'Unable to update status.');
    }
  };

  const handleDeleteUsername = async () => {
    if (!deleteUsernameTarget || !isPrincipalAdmin) return;
    setSaving(true);
    try {
      await followupUsersService.deleteUsername(deleteUsernameTarget.id);
      showToast('success', `Username ${deleteUsernameTarget.username} deleted.`);
      setDeleteUsernameTarget(null);
      fetchData();
    } catch (err: any) {
      showToast('error', err.message || 'Unable to delete.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-semibold shadow-xs ${
          toastMessage.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          {toastMessage.type === 'success'
            ? <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
            : <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />}
          <span>{toastMessage.message}</span>
        </div>
      )}

      {/* Restricted Access Banner if not Principal Admin */}
      {!isPrincipalAdmin && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm mb-1">
              {t('Accès restreint aux Administrateurs Principaux', 'Restricted Access to Principal Administrators')}
            </h4>
            <p className="text-xs">
              {t(
                'Seuls les administrateurs principaux peuvent créer, modifier ou supprimer les Applicants et Usernames. Vous êtes actuellement en mode lecture seule.',
                'Only principal administrators can create, edit, or delete Applicants and Usernames. You are currently in read-only mode.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Main Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#FC9905]" />
            <span>{t('Gestion des Applicants & Usernames', 'Applicants & Usernames Management')}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t(
              "Associez les adresses email d'administrateurs aux noms d'applicants et gérez la liste dynamique des agents.",
              'Manage admin email to applicant mapping and the dynamic list of agents.'
            )}
          </p>
        </div>

        <button
          onClick={fetchData}
          disabled={loading}
          className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          <span>{t('Rafraîchir', 'Refresh')}</span>
        </button>
      </div>

      {/* Grid side-by-side : Applicants (Left) | Usernames (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ============================================================ */}
        {/* PANEL 1 : APPLICANTS (Email Admin -> Applicant Name) */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                    {t('Applicants', 'Applicants')}
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {t('Email admin ↔ Nom applicant', 'Admin email ↔ Applicant name mapping')}
                  </p>
                </div>
              </div>

              {isPrincipalAdmin && (
                <button
                  onClick={() => handleOpenApplicantModal()}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('+ Ajouter', '+ Add')}</span>
                </button>
              )}
            </div>

            {/* Search Applicant */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchApplicant}
                onChange={(e) => setSearchApplicant(e.target.value)}
                placeholder={t('Rechercher email ou nom...', 'Search email or applicant name...')}
                className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Table Applicants */}
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto followup-users-scroll border border-gray-100 dark:border-gray-800 rounded-xl" style={{ scrollbarWidth: 'thin' }}>
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-900/60 text-gray-400 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">{t('Email Admin', 'Admin Email')}</th>
                    <th className="py-2.5 px-3">{t('Nom Applicant', 'Applicant Name')}</th>
                    <th className="py-2.5 px-3 text-center">{t('Statut', 'Status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('Actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400">
                        {t('Chargement...', 'Loading...')}
                      </td>
                    </tr>
                  ) : filteredApplicants.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400">
                        {t('Aucun applicant trouvé.', 'No applicants found.')}
                      </td>
                    </tr>
                  ) : (
                    filteredApplicants.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-gray-600 dark:text-gray-300 truncate max-w-[140px]">
                          {item.email}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-gray-900 dark:text-white truncate max-w-[130px]">
                          {item.applicant_name}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleToggleApplicantStatus(item)}
                            disabled={!isPrincipalAdmin}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              item.is_active ? 'text-emerald-500 hover:text-emerald-600' : 'text-gray-400 hover:text-gray-500'
                            }`}
                            title={item.is_active ? t('Actif (cliquer pour désactiver)', 'Active (Click to deactivate)') : t('Inactif (cliquer pour activer)', 'Inactive (Click to activate)')}
                          >
                            {item.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isPrincipalAdmin && (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleOpenApplicantModal(item)}
                                className="p-1 text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-lg cursor-pointer"
                                title={t('Modifier', 'Edit')}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteApplicantTarget(item)}
                                className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                                title={t('Supprimer', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="text-[11px] text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
            {t('Total Applicants', 'Total Applicants')}: <strong>{applicants.length}</strong> ({t('Actifs', 'Active')}: {applicants.filter(a => a.is_active).length})
          </div>
        </div>


        {/* ============================================================ */}
        {/* PANEL 2 : USERNAMES (Liste dynamique des utilisateurs) */}
        {/* ============================================================ */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <UserRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                    {t('Usernames', 'Usernames')}
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {t('Liste dynamique des agents / utilisateurs', 'List of agents / usernames')}
                  </p>
                </div>
              </div>

              {isPrincipalAdmin && (
                <button
                  onClick={() => handleOpenUsernameModal()}
                  className="px-3 py-1.5 bg-[#FC9905] hover:bg-[#e68a00] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('+ Ajouter', '+ Add')}</span>
                </button>
              )}
            </div>

            {/* Search Username */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
                placeholder={t('Rechercher un username...', 'Search username...')}
                className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>

            {/* Table Usernames */}
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto followup-users-scroll border border-gray-100 dark:border-gray-800 rounded-xl" style={{ scrollbarWidth: 'thin' }}>
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-900/60 text-gray-400 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">{t('Username', 'Username')}</th>
                    <th className="py-2.5 px-3 text-center">{t('Statut', 'Status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('Actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {loading ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-gray-400">
                        {t('Chargement...', 'Loading...')}
                      </td>
                    </tr>
                  ) : filteredUsernames.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-gray-400">
                        {t('Aucun username trouvé.', 'No usernames found.')}
                      </td>
                    </tr>
                  ) : (
                    filteredUsernames.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                        <td className="py-2.5 px-3 font-bold text-gray-900 dark:text-white truncate max-w-[200px]">
                          {item.username}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleToggleUsernameStatus(item)}
                            disabled={!isPrincipalAdmin}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              item.is_active ? 'text-emerald-500 hover:text-emerald-600' : 'text-gray-400 hover:text-gray-500'
                            }`}
                            title={item.is_active ? t('Actif (cliquer pour désactiver)', 'Active (Click to deactivate)') : t('Inactif (cliquer pour activer)', 'Inactive (Click to activate)')}
                          >
                            {item.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isPrincipalAdmin && (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleOpenUsernameModal(item)}
                                className="p-1 text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg cursor-pointer"
                                title={t('Modifier', 'Edit')}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteUsernameTarget(item)}
                                className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                                title={t('Supprimer', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="text-[11px] text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
            {t('Total Usernames', 'Total Usernames')}: <strong>{usernames.length}</strong> ({t('Actifs', 'Active')}: {usernames.filter(u => u.is_active).length})
          </div>
        </div>

      </div>

      {/* ============================================================ */}
      {/* MODAL APPLICANT (Add / Edit) */}
      {/* ============================================================ */}
      {isApplicantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-500/10 text-purple-600 rounded-xl">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {editingApplicant ? t('Modifier l\'Applicant', 'Edit Applicant') : t('Ajouter un Applicant', 'Add Applicant')}
                </h3>
              </div>
              <button onClick={() => setIsApplicantModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApplicant} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  {t('Email Admin *', 'Admin Email *')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={applicantEmailInput}
                    onChange={(e) => setApplicantEmailInput(e.target.value)}
                    placeholder="email@overseastaffingsolutions.com"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  {t('Nom de l\'Applicant *', 'Applicant Name *')}
                </label>
                <input
                  type="text"
                  value={applicantNameInput}
                  onChange={(e) => setApplicantNameInput(e.target.value)}
                  placeholder="e.g. John Doe"
                  required
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="applicantActive"
                  checked={applicantActiveInput}
                  onChange={(e) => setApplicantActiveInput(e.target.checked)}
                  className="w-4 h-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500 cursor-pointer"
                />
                <label htmlFor="applicantActive" className="text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                  {t('Compte actif', 'Active account')}
                </label>
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsApplicantModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t('Annuler', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                >
                  {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>{editingApplicant ? t('Enregistrer', 'Save') : t('Ajouter', 'Add')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL USERNAME (Add / Edit) */}
      {/* ============================================================ */}
      {isUsernameModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500/10 text-amber-600 rounded-xl">
                  <UserRound className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {editingUsername ? t('Modifier le Username', 'Edit Username') : t('Ajouter un Username', 'Add Username')}
                </h3>
              </div>
              <button onClick={() => setIsUsernameModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUsername} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  {t('Nom d\'agent / Username *', 'Agent Name / Username *')}
                </label>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  required
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="usernameActive"
                  checked={usernameActiveInput}
                  onChange={(e) => setUsernameActiveInput(e.target.checked)}
                  className="w-4 h-4 text-[#FC9905] rounded border-gray-300 focus:ring-[#FC9905] cursor-pointer"
                />
                <label htmlFor="usernameActive" className="text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                  {t('Username actif dans les listes déroulantes', 'Active username in dropdowns')}
                </label>
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUsernameModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t('Annuler', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#FC9905] hover:bg-[#e68a00] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                >
                  {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>{editingUsername ? t('Enregistrer', 'Save') : t('Ajouter', 'Add')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE APPLICANT MODAL */}
      {deleteApplicantTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {t('Confirmer la suppression', 'Confirm Deletion')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {t('Supprimer l\'applicant', 'Delete applicant')} <span className="font-bold">{deleteApplicantTarget.applicant_name}</span> ({deleteApplicantTarget.email}) ?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeleteApplicantTarget(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
              >
                {t('Annuler', 'Cancel')}
              </button>
              <button
                onClick={handleDeleteApplicant}
                disabled={saving}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                <span>{t('Supprimer', 'Delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE USERNAME MODAL */}
      {deleteUsernameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {t('Confirmer la suppression', 'Confirm Deletion')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {t('Supprimer le username', 'Delete username')} <span className="font-bold">{deleteUsernameTarget.username}</span> ?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeleteUsernameTarget(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
              >
                {t('Annuler', 'Cancel')}
              </button>
              <button
                onClick={handleDeleteUsername}
                disabled={saving}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                <span>{t('Supprimer', 'Delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
