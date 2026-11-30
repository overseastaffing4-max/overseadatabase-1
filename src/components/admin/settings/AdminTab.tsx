// src/components/admin/settings/AdminTab.tsx
import React, { useState, useEffect } from 'react';
import { Shield, Plus, Key, Trash2, Search, RefreshCw, CheckCircle, AlertCircle, X, Check, Mail, UserCheck, ShieldAlert, Lock, Eye, EyeOff } from 'lucide-react';
import { adminService, Admin } from '../../../services/adminService';
import { registerHistoryService } from '../../../services/registerHistoryService';
import { useLanguage } from '../../../LanguageContext';

interface AdminTabProps {
  adminEmail?: string;
}

export default function AdminTab({ adminEmail }: AdminTabProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);

  // Form states
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const list = await adminService.getAllAdmins();
      setAdmins(list);
    } catch (err: any) {
      console.warn('Erreur chargement administrateurs:', err);
      showToast('error', err.message || 'Impossible de charger la liste des administrateurs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToastMessage({ type, message });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Password visibility
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const toggleShowPassword = (adminId: string) => {
    setShowPasswords(prev => ({ ...prev, [adminId]: !prev[adminId] }));
  };

  const session = adminService.getSession();
  const currentEmail = (adminEmail || session?.email || '').trim().toLowerCase();

  const currentAdminObj = admins.find(a => a.email.toLowerCase().trim() === currentEmail);
  const currentRole = currentAdminObj?.role || session?.role || 'secondary';
  const isPrincipalAdmin = currentRole === 'principal' || currentRole === 'superadmin' || currentRole === 'Super Admin' || currentEmail === 'mikethompson@overseastaffingsolutions.com';

  // Secondary admin sees ONLY their own line
  const visibleAdmins = admins.filter((adm) => {
    if (!isPrincipalAdmin && currentEmail) {
      return adm.email.toLowerCase().trim() === currentEmail;
    }
    return true;
  });

  // Filter admins
  const filteredAdmins = visibleAdmins.filter((adm) => {
    const q = searchQuery.toLowerCase().trim();
    return !q || adm.email.toLowerCase().includes(q);
  });

  const handleRoleChange = async (adminId: string, targetEmail: string, newRole: 'principal' | 'secondary') => {
    if (!isPrincipalAdmin) return;
    setUpdatingRoleId(adminId);
    try {
      await adminService.updateAdminRole(adminId, newRole);
      showToast('success', `Rôle de ${targetEmail} mis à jour vers ${newRole === 'principal' ? 'Principal' : 'Secondaire'}.`);
      fetchAdmins();
    } catch (err: any) {
      showToast('error', err.message || 'Impossible de modifier le rôle.');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // Handle Add Admin
  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFormError('Veuillez saisir une adresse email valide.');
      return;
    }

    if (newPassword.length < 8) {
      setFormError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setFormError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setFormSaving(true);
    try {
      const created = await adminService.createAdmin(cleanEmail, newPassword);

      // Audit log
      await registerHistoryService.logAction({
        action_type: 'create_admin',
        action_description: `Création de l'administrateur ${created.email}`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
        metadata: { target_admin_id: created.id, target_admin_email: created.email },
      });

      setIsAddModalOpen(false);
      setNewEmail('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', `L'administrateur ${created.email} a été créé avec succès.`);
      fetchAdmins();
    } catch (err: any) {
      setFormError(err.message || "Erreur lors de la création de l'administrateur.");
    } finally {
      setFormSaving(false);
    }
  };

  // Handle Password Update
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmin) return;
    setFormError('');

    if (editPassword.length < 8) {
      setFormError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (editPassword !== editConfirmPassword) {
      setFormError('Les mots de passe ne correspondent pas.');
      return;
    }

    setFormSaving(true);
    try {
      await adminService.updateAdminPassword(selectedAdmin.id, editPassword);

      // Audit log
      await registerHistoryService.logAction({
        action_type: 'update_admin_password',
        action_description: `Mise à jour du mot de passe pour l'administrateur ${selectedAdmin.email}`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
        metadata: { target_admin_id: selectedAdmin.id, target_admin_email: selectedAdmin.email },
      });

      setIsPasswordModalOpen(false);
      setEditPassword('');
      setEditConfirmPassword('');
      setSelectedAdmin(null);
      showToast('success', `Mot de passe mis à jour pour ${selectedAdmin.email}.`);
      fetchAdmins();
    } catch (err: any) {
      setFormError(err.message || 'Erreur lors de la mise à jour du mot de passe.');
    } finally {
      setFormSaving(false);
    }
  };

  // Handle Delete Admin
  const handleDeleteAdmin = async () => {
    if (!selectedAdmin) return;
    setFormSaving(true);
    try {
      await adminService.deleteAdmin(selectedAdmin.id, adminEmail || '', selectedAdmin.email);

      // Audit log
      await registerHistoryService.logAction({
        action_type: 'delete_admin',
        action_description: `Suppression de l'administrateur ${selectedAdmin.email}`,
        admin_email: adminEmail || 'admin@overseastaffing.com',
        metadata: { target_admin_id: selectedAdmin.id, target_admin_email: selectedAdmin.email },
      });

      setIsDeleteModalOpen(false);
      setSelectedAdmin(null);
      showToast('success', `Administrateur supprimé avec succès.`);
      fetchAdmins();
    } catch (err: any) {
      showToast('error', err.message || 'Impossible de supprimer cet administrateur.');
      setIsDeleteModalOpen(false);
    } finally {
      setFormSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Banner */}
      {toastMessage && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-semibold shadow-xs ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          )}
          <span>{toastMessage.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-[#FC9905]" />
            <span>{isFr ? 'Gestion des Administrateurs' : 'Admin Account Management'}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {isFr ? "Gérez les comptes d'accès administrateur authentifiés dans la base Supabase" : 'Manage authenticated administrator access accounts in Supabase database'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={fetchAdmins}
            disabled={loading}
            className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
            <span>{isFr ? 'Actualiser' : 'Refresh'}</span>
          </button>

          {isPrincipalAdmin && (
            <button
              onClick={() => {
                setFormError('');
                setNewEmail('');
                setNewPassword('');
                setConfirmPassword('');
                setIsAddModalOpen(true);
              }}
              className="px-4 py-2.5 bg-[#FC9905] hover:bg-[#E08804] text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ {isFr ? 'Ajouter un Admin' : 'Add Admin'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={isFr ? "Rechercher un administrateur par email..." : "Search administrator by email..."}
          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] transition-all"
        />
      </div>

      {/* Admins Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 font-bold border-b border-gray-100 dark:border-gray-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">{isFr ? 'Administrateur' : 'Administrator'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Mot de passe' : 'Password'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Date de Création' : 'Created Date'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Rôle' : 'Role'}</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#FC9905]" />
                    <span>Chargement des administrateurs...</span>
                  </td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                    <span>Aucun administrateur trouvé.</span>
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((adm) => {
                  const isCurrent = currentEmail && adm.email.toLowerCase() === currentEmail;

                  return (
                    <tr key={adm.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors">
                      {/* Email */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                              <span>{adm.email}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-[#FC9905]/20 text-[#FC9905] dark:bg-[#FC9905]/30 rounded-md">
                                  Vous
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-gray-400">ID: {adm.id.slice(0, 8)}...</div>
                          </div>
                        </div>
                      </td>

                      {/* Password */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center bg-gray-100 dark:bg-gray-800/70 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                            <Lock className="w-3.5 h-3.5 text-gray-400 mr-2 shrink-0" />
                            <span className="font-mono text-xs text-gray-700 dark:text-gray-300 tracking-wider">
                              {showPasswords[adm.id] ? (adm.password || 'Non défini') : '••••••••'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleShowPassword(adm.id)}
                            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
                            title={showPasswords[adm.id] ? "Masquer" : "Afficher"}
                          >
                            {showPasswords[adm.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>

                      {/* Created At */}
                      <td className="py-3.5 px-4 font-medium text-gray-600 dark:text-gray-300">
                        {adm.created_at ? new Date(adm.created_at).toLocaleDateString('fr-FR', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : 'N/A'}
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-4">
                        {isPrincipalAdmin ? (
                          <select
                            value={adm.role === 'principal' ? 'principal' : 'secondary'}
                            onChange={(e) => handleRoleChange(adm.id, adm.email, e.target.value as 'principal' | 'secondary')}
                            disabled={updatingRoleId === adm.id}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-bold outline-none cursor-pointer transition-all ${
                              adm.role === 'principal'
                                ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30'
                                : 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/20'
                            } disabled:opacity-50`}
                          >
                            <option value="secondary">Secondaire</option>
                            <option value="principal">Principal</option>
                          </select>
                        ) : (
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                            adm.role === 'principal'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                              : 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/20'
                          }`}>
                            {adm.role === 'principal' ? 'Principal' : 'Secondaire'}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Change Password */}
                          <button
                            onClick={() => {
                              setSelectedAdmin(adm);
                              setEditPassword('');
                              setEditConfirmPassword('');
                              setFormError('');
                              setIsPasswordModalOpen(true);
                            }}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Modifier le mot de passe"
                          >
                            <Key className="w-3.5 h-3.5" />
                            <span>Mot de passe</span>
                          </button>

                          {/* Delete Admin */}
                          <button
                            disabled={!!isCurrent}
                            onClick={() => {
                              setSelectedAdmin(adm);
                              setIsDeleteModalOpen(true);
                            }}
                            className={`p-2 rounded-xl transition-colors cursor-pointer ${
                              isCurrent
                                ? 'text-gray-300 dark:text-gray-700 cursor-not-allowed opacity-50'
                                : 'text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                            title={isCurrent ? "Vous ne pouvez pas supprimer votre propre compte" : "Supprimer cet administrateur"}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE ADMIN MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#110195]/10 dark:bg-blue-950/60 text-[#110195] dark:text-[#FC9905] rounded-xl">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white font-serif">
                  Ajouter un Administrateur
                </h3>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Adresse Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="admin@overseastaffing.com"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Mot de passe (Min. 8 caractères) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Confirmer le mot de passe *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                </div>
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="px-5 py-2 bg-[#FC9905] hover:bg-[#E08804] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                >
                  {formSaving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Créer L'Administrateur</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE PASSWORD MODAL */}
      {isPasswordModalOpen && selectedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500/10 text-amber-600 rounded-xl">
                  <Key className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white font-serif">
                  Modifier le Mot de Passe
                </h3>
              </div>
              <button onClick={() => setIsPasswordModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Changement du mot de passe pour <span className="font-bold text-gray-800 dark:text-gray-200">{selectedAdmin.email}</span>
            </p>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Nouveau mot de passe (Min. 8 car.) *
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Confirmer le nouveau mot de passe *
                </label>
                <input
                  type="password"
                  value={editConfirmPassword}
                  onChange={(e) => setEditConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="px-5 py-2 bg-[#FC9905] hover:bg-[#E08804] text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                >
                  {formSaving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Changer le Mot de Passe</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && selectedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4 text-center my-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Confirmer la suppression</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Êtes-vous sûr de vouloir supprimer le compte administrateur <span className="font-bold text-gray-900 dark:text-white">{selectedAdmin.email}</span> ?
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={handleDeleteAdmin}
                disabled={formSaving}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                {formSaving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                <span>Oui, Supprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
