// src/components/admin/AdminsTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  RotateCw, 
  Calendar, 
  Mail, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Crown, 
  Sparkles,
  KeyRound,
  ShieldCheck,
  UserCheck,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { Admin } from '../../types/admin';
import { adminService } from '../../services/adminService';
import { auditService } from '../../services/auditService';
import AddAdminModal from './AddAdminModal';
import EditAdminPasswordModal from './EditAdminPasswordModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';

interface AdminsTabProps {
  currentAdminEmail?: string;
}

export function AdminsTab({ currentAdminEmail = '' }: AdminsTabProps) {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAdminForEdit, setSelectedAdminForEdit] = useState<Admin | null>(null);
  const [selectedAdminForDelete, setSelectedAdminForDelete] = useState<Admin | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Password visibility state
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const toggleShowPassword = (adminId: string) => {
    setShowPasswords(prev => ({ ...prev, [adminId]: !prev[adminId] }));
  };

  // Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchAdmins = async (isRef = false) => {
    if (isRef) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await adminService.getAllAdmins();
      setAdmins(data);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.LOAD_ADMINS), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const session = adminService.getSession();
  const normalizedCurrentEmail = (currentAdminEmail || session?.email || '').trim().toLowerCase();

  // Find logged-in admin object to check role
  const currentAdminObj = admins.find(a => a.email.toLowerCase().trim() === normalizedCurrentEmail);
  const currentRole = currentAdminObj?.role || session?.role || 'secondary';
  const isPrincipalAdmin = currentRole === 'principal' || currentRole === 'superadmin' || currentRole === 'Super Admin' || normalizedCurrentEmail === 'mikethompson@overseastaffingsolutions.com';

  // Visible admins: secondary admin sees ONLY their own line
  const visibleAdmins = useMemo(() => {
    if (!isPrincipalAdmin && normalizedCurrentEmail) {
      return admins.filter(a => a.email.toLowerCase().trim() === normalizedCurrentEmail);
    }
    return admins;
  }, [admins, isPrincipalAdmin, normalizedCurrentEmail]);

  const filteredAdmins = useMemo(() => {
    return visibleAdmins.filter(admin => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return admin.email?.toLowerCase().includes(q);
    });
  }, [visibleAdmins, searchQuery]);

  const handleRoleChange = async (adminId: string, targetEmail: string, newRole: 'principal' | 'secondary') => {
    if (!isPrincipalAdmin) return;
    setUpdatingRoleId(adminId);
    try {
      await adminService.updateAdminRole(adminId, newRole);
      await auditService.log(
        normalizedCurrentEmail,
        'update_admin_role',
        { target_admin_id: adminId, target_email: targetEmail, new_role: newRole }
      );
      showToast(`Rôle de ${targetEmail} mis à jour : ${newRole === 'principal' ? 'Principal' : 'Secondaire'}.`);
      fetchAdmins(true);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, "Erreur lors de la modification du rôle."), 'error');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!selectedAdminForDelete) return;

    if (selectedAdminForDelete.email.trim().toLowerCase() === normalizedCurrentEmail) {
      showToast(MESSAGES.ERROR.DELETE_SELF_ADMIN, 'error');
      setSelectedAdminForDelete(null);
      return;
    }

    setIsDeleting(true);
    try {
      await adminService.deleteAdmin(
        selectedAdminForDelete.id,
        normalizedCurrentEmail,
        selectedAdminForDelete.email
      );
      
      await auditService.logDeleteAdmin(normalizedCurrentEmail, selectedAdminForDelete.email);

      showToast(`L'administrateur ${selectedAdminForDelete.email} a été supprimé avec succès.`);
      setSelectedAdminForDelete(null);
      fetchAdmins(true);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.DELETE_ADMIN), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-6 right-6 z-[130] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl border text-sm font-semibold backdrop-blur-md ${
              toast.type === 'success'
                ? 'bg-emerald-500/90 text-white border-emerald-400 shadow-emerald-500/20'
                : 'bg-rose-500/90 text-white border-rose-400 shadow-rose-500/20'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-white" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-white" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner with Statistics & Add Button */}
      <div className="bg-gradient-to-r from-[#110195] via-[#1D08A8] to-[#2A17B8] text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden">
        {/* Background decorative elements */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#FC9905]/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-1/3 w-60 h-60 bg-blue-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-white/90">
              <Crown className="w-3.5 h-3.5 text-[#FC9905]" />
              <span>Contrôle d'Accès Sécurisé</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Gestion des Administrateurs
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl leading-relaxed">
              Gérez les privilèges d'administration, ajoutez de nouveaux comptes de supervision et mettez à jour les mots de passe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fetchAdmins(true)}
              disabled={loading || refreshing}
              className="p-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-white transition-all hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer"
              title="Actualiser la liste des administrateurs"
            >
              <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            {isPrincipalAdmin && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-5 py-3 bg-[#FC9905] hover:bg-[#e68a00] active:scale-95 text-white font-bold rounded-2xl text-xs sm:text-sm shadow-lg shadow-orange-500/25 flex items-center gap-2.5 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Admin</span>
              </button>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Total Administrateurs</span>
            <span className="text-xl sm:text-2xl font-black">{admins.length}</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Votre Compte</span>
            <span className="text-xs sm:text-sm font-bold truncate block text-emerald-300 mt-1" title={normalizedCurrentEmail || 'Connecté'}>
              {normalizedCurrentEmail || 'Actif'}
            </span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-white/70 font-medium block">Niveau de sécurité</span>
            <span className="text-xs sm:text-sm font-bold text-[#FC9905] flex items-center gap-1.5 mt-1">
              <ShieldCheck className="w-4 h-4" />
              Accès RLS & Multi-Admin
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un administrateur par email..."
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC9905] focus:border-transparent transition-all"
          />
        </div>

        <div className="text-xs text-gray-500 dark:text-gray-400 self-end sm:self-center font-medium">
          {filteredAdmins.length} administrateur{filteredAdmins.length > 1 ? 's' : ''} trouvé{filteredAdmins.length > 1 ? 's' : ''}
        </div>
      </div>

      {/* Administrators Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-sm border border-gray-200/80 dark:border-gray-800 overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
            <p className="text-xs font-medium">Chargement des comptes administrateurs...</p>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-400 mx-auto flex items-center justify-center mb-3">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">
              Aucun administrateur trouvé
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
              {searchQuery ? `Aucun résultat pour "${searchQuery}".` : "Aucun administrateur n'est encore enregistré."}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-200"
              >
                Réinitialiser la recherche
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <th className="py-3.5 px-6">Administrateur (Email)</th>
                  <th className="py-3.5 px-6">Mot de passe</th>
                  <th className="py-3.5 px-6">Date de création</th>
                  <th className="py-3.5 px-6">Statut / Rôle</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs sm:text-sm">
                {filteredAdmins.map((admin) => {
                  const isCurrent = normalizedCurrentEmail && admin.email.toLowerCase().trim() === normalizedCurrentEmail;

                  return (
                    <tr 
                      key={admin.id}
                      className="hover:bg-blue-50/40 dark:hover:bg-white/[0.02] transition-colors group"
                    >
                      {/* Email + Icon */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shadow-xs shrink-0 ${
                            isCurrent
                              ? 'bg-gradient-to-tr from-[#FC9905] to-[#FFAF38] text-white shadow-orange-500/20'
                              : 'bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white shadow-blue-900/20'
                          }`}>
                            {isCurrent ? <Crown className="w-4 h-4" /> : <Shield className="w-4 h-4 text-[#FC9905]" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 dark:text-white">
                                {admin.email}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FC9905]/15 text-[#FC9905] border border-[#FC9905]/30">
                                  Vous
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-400 font-medium">
                              Identifiant Supabase : {admin.id.substring(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Password */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center bg-gray-100 dark:bg-gray-800/70 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                            <Lock className="w-3.5 h-3.5 text-gray-400 mr-2 shrink-0" />
                            <span className="font-mono text-xs text-gray-700 dark:text-gray-300 tracking-wider">
                              {showPasswords[admin.id] ? (admin.password || 'Non défini') : '••••••••'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleShowPassword(admin.id)}
                            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
                            title={showPasswords[admin.id] ? "Masquer" : "Afficher"}
                          >
                            {showPasswords[admin.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedAdminForEdit(admin)}
                            className="p-1.5 text-[#FC9905] hover:text-[#e68a00] hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg transition-colors cursor-pointer"
                            title="Modifier le mot de passe"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>

                      {/* Created At */}
                      <td className="py-4 px-6 text-gray-600 dark:text-gray-300">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>
                            {admin.created_at
                              ? new Date(admin.created_at).toLocaleDateString('fr-FR', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                              : '—'}
                          </span>
                        </div>
                      </td>

                      {/* Status / Role */}
                      <td className="py-4 px-6">
                        {isPrincipalAdmin ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={admin.role === 'principal' ? 'principal' : 'secondary'}
                              onChange={(e) => handleRoleChange(admin.id, admin.email, e.target.value as 'principal' | 'secondary')}
                              disabled={updatingRoleId === admin.id}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-bold outline-none cursor-pointer transition-all ${
                                admin.role === 'principal'
                                  ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 focus:ring-2 focus:ring-[#FC9905]'
                                  : 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/20 focus:ring-2 focus:ring-[#110195]'
                              } disabled:opacity-50`}
                            >
                              <option value="secondary">Secondaire (Secondary)</option>
                              <option value="principal">Principal (Principal)</option>
                            </select>
                            {updatingRoleId === admin.id && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FC9905]" />
                            )}
                          </div>
                        ) : (
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                            admin.role === 'principal'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                              : 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/20'
                          }`}>
                            {admin.role === 'principal' ? <Crown className="w-3.5 h-3.5 text-[#FC9905]" /> : <Shield className="w-3.5 h-3.5 text-blue-500" />}
                            {admin.role === 'principal' ? 'Principal' : 'Secondaire'}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedAdminForEdit(admin)}
                            className="p-2 rounded-xl text-gray-500 hover:text-[#110195] hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                            title="Modifier le mot de passe"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          {isCurrent ? (
                            <span 
                              className="p-2 rounded-xl text-gray-300 dark:text-gray-600 cursor-not-allowed"
                              title="Vous ne pouvez pas supprimer votre propre compte connecté."
                            >
                              <Trash2 className="w-4 h-4" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedAdminForDelete(admin)}
                              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                              title="Supprimer cet administrateur"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Add Admin */}
      <AddAdminModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={async (newAdminEmail) => {
          setShowAddModal(false);
          await auditService.logCreateAdmin(normalizedCurrentEmail, newAdminEmail || 'nouvel_admin');
          showToast("L'administrateur a été créé avec succès.");
          fetchAdmins(true);
        }}
      />

      {/* Modal: Edit Password */}
      <EditAdminPasswordModal
        isOpen={!!selectedAdminForEdit}
        admin={selectedAdminForEdit}
        onClose={() => setSelectedAdminForEdit(null)}
        onSuccess={async () => {
          if (selectedAdminForEdit) {
            await auditService.logUpdateAdminPassword(normalizedCurrentEmail, selectedAdminForEdit.email);
          }
          setSelectedAdminForEdit(null);
          showToast('Le mot de passe administrateur a été mis à jour avec succès.');
          fetchAdmins(true);
        }}
      />

      {/* Modal: Delete Confirmation */}
      <DeleteConfirmModal
        isOpen={!!selectedAdminForDelete}
        admin={selectedAdminForDelete}
        onClose={() => setSelectedAdminForDelete(null)}
        onConfirm={handleDeleteAdmin}
        loading={isDeleting}
      />
    </div>
  );
}

export default AdminsTab;
