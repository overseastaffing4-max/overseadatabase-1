import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { projectCredentialsService } from '../../services/projectCredentialsService';
import { projectHistoryService } from '../../services/projectHistoryService';
import { registerHistoryService } from '../../services/registerHistoryService';
import { 
  UserPlus, 
  Users, 
  Search, 
  Edit3, 
  Trash2, 
  Key, 
  Check, 
  Copy, 
  Eye, 
  EyeOff, 
  Loader2, 
  X, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck, 
  ShieldAlert,
  RotateCw,
  Crown,
  KeyRound,
  Lock,
  ArrowRight,
  Info,
  Shield,
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import { useLanguage } from '../../LanguageContext';
import { ensureDefaultCredentials } from '../../utils/seedCredentials';
import { AdminCredential, AdminRole } from '../../types/settings';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { filterAllowedInput, isValidName, sanitizeInput } from '../../utils/security';
import { AdminSession, getSuperAdminSession } from '../../ProtectedRoute';

interface SettingsAdminsTabProps {
  session?: AdminSession | null;
  auditTarget?: 'project' | 'register';
}

const normalizeAdminRole = (role?: string | null): 'Super Admin' | 'Admin' | 'Member' | '' => {
  const low = String(role || '').trim().toLowerCase();
  if (!low) return '';
  if (['super admin', 'supreme admin', 'superadmin', 'principal'].includes(low)) return 'Super Admin';
  if (low === 'admin - 1' || low === 'member') return 'Member';
  if (low === 'super' || low === 'admin') return 'Admin';
  return 'Member';
};

export default function SettingsAdminsTab({ session, auditTarget = 'project' }: SettingsAdminsTabProps = {}) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  // Current session & role determination (no insecure Super Admin fallback)
  const currentSession = session || (() => {
    try {
      const regStored = sessionStorage.getItem('register_settings_session');
      if (regStored) return JSON.parse(regStored);
    } catch {}
    const superSession = getSuperAdminSession();
    if (superSession) return superSession;
    try {
      const projStored = sessionStorage.getItem('project_session');
      if (projStored) return JSON.parse(projStored);
    } catch {}
    return null;
  })();

  const currentUserRole = currentSession?.role ? normalizeAdminRole(currentSession.role) : '';
  const isSuperAdmin = currentUserRole === 'Super Admin';
  const isAdmin = currentUserRole === 'Admin';
  const isMember = !currentUserRole || (!isSuperAdmin && !isAdmin);

  const canEditTarget = (targetRole: string): boolean => {
    if (isSuperAdmin) return true;
    if (isAdmin) return normalizeAdminRole(targetRole) === 'Member';
    return false;
  };

  const logCredentialAudit = async (actionType: string, description: string) => {
    const actorName = currentSession?.nameUser || 'Admin';
    if (auditTarget === 'register') {
      await registerHistoryService.logAction({
        action_type: actionType,
        action_description: description,
        employee_name: actorName,
        admin_email: actorName,
      });
    } else {
      await projectHistoryService.log({
        action_type: actionType,
        action_description: description,
        performed_by: actorName,
      });
    }
  };

  const [admins, setAdmins] = useState<AdminCredential[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminCredential | null>(null);
  const [formData, setFormData] = useState<{ nameUser: string; pinCode: string; role: AdminRole }>({
    nameUser: '',
    pinCode: '',
    role: 'Admin'
  });
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dedicated "Changer de Code PIN" Modal State
  const [isChangePinModalOpen, setIsChangePinModalOpen] = useState(false);
  const [targetPinAdmin, setTargetPinAdmin] = useState<AdminCredential | null>(null);
  const [changePinData, setChangePinData] = useState({
    oldPin: '',
    newPin: '',
    confirmPin: ''
  });
  const [changePinError, setChangePinError] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [showOldPin, setShowOldPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);

  // Delete modal state
  const [deletingAdmin, setDeletingAdmin] = useState<AdminCredential | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // PIN visibility toggles
  const [visiblePins, setVisiblePins] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Role restriction info panel toggle
  const [showRestrictionsGuide, setShowRestrictionsGuide] = useState(true);

  useEffect(() => {
    if (!currentUserRole || isMember) {
      setIsLoading(false);
      return;
    }
    initAndFetch();
  }, [currentUserRole, isMember]);

  const initAndFetch = async () => {
    await ensureDefaultCredentials();
    await fetchAdmins();
  };

  const fetchAdmins = async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const creds = await projectCredentialsService.getAllCredentials();
      const list: AdminCredential[] = creds.map(d => {
        let role = d.role;
        if (!role) {
          role = (d.nameUser === 'MIKE THOMPSON' || d.name_user === 'MIKE THOMPSON') ? 'Super Admin' : 'Admin';
        }
        if (role === 'Super') {
          role = 'Admin';
        }
        if (role === 'admin - 1' || role === 'member') {
          role = 'Member';
        }
        return {
          id: d.id,
          nameUser: d.name_user || d.nameUser || d.name || 'Admin',
          name: d.name_user || d.name || d.nameUser || 'Admin',
          pinCode: d.pin || d.pinCode || '',
          pin: d.pin || d.pinCode || '',
          role: role as AdminRole,
          createdAt: d.created_at || d.createdAt || new Date().toISOString(),
          updatedAt: d.updated_at || d.updatedAt
        };
      });

      setAdmins(list);
    } catch (err) {
      console.error('Erreur lors du chargement des admins:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // Counts by role
  const superAdminCount = useMemo(() => {
    return admins.filter(a => a.role === 'Super Admin' || a.role === 'Supreme Admin').length;
  }, [admins]);

  const adminCount = useMemo(() => {
    return admins.filter(a => a.role === 'Admin').length;
  }, [admins]);

  const memberCount = useMemo(() => {
    return admins.filter(a => a.role === 'Member' || a.role === 'member' || a.role === 'admin - 1').length;
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    return admins.filter(a => {
      const nameMatch = (a.nameUser || '').toLowerCase().includes(searchQuery.toLowerCase());
      const pinMatch = (a.pinCode || '').includes(searchQuery);
      const roleMatch = (a.role || '').toLowerCase().includes(searchQuery.toLowerCase());
      const idMatch = (a.id || '').toLowerCase().includes(searchQuery.toLowerCase());
      return nameMatch || pinMatch || roleMatch || idMatch;
    });
  }, [admins, searchQuery]);

  const handleOpenAddModal = (defaultRole: AdminRole = 'Admin') => {
    if (isMember) return;
    setEditingAdmin(null);
    setFormData({ 
      nameUser: '', 
      pinCode: '', 
      role: !isSuperAdmin ? 'Member' : defaultRole 
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (admin: AdminCredential) => {
    if (!canEditTarget(admin.role)) {
      setToastMessage({
        text: isFr 
          ? "Action refusée : Seul un Super Admin peut modifier un compte Admin ou Super Admin." 
          : "Action denied: Only a Super Admin can edit an Admin or Super Admin account.",
        type: 'error'
      });
      return;
    }

    setEditingAdmin(admin);
    let role = normalizeAdminRole(admin.role) || 'Member';
    setFormData({
      nameUser: admin.nameUser || admin.name || '',
      pinCode: admin.pinCode || admin.pin || '',
      role: role as AdminRole
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenChangePinModal = (target?: AdminCredential, prefilledOldPin?: string) => {
    if (isMember) return;
    if (target && !canEditTarget(target.role)) {
      setToastMessage({
        text: isFr 
          ? "Action refusée : Seul un Super Admin peut modifier le PIN d'un Admin ou Super Admin." 
          : "Action denied: Only a Super Admin can change an Admin or Super Admin's PIN.",
        type: 'error'
      });
      return;
    }

    setTargetPinAdmin(target || null);
    setChangePinData({
      oldPin: prefilledOldPin || (target && isSuperAdmin ? target.pinCode || target.pin || '' : ''),
      newPin: '',
      confirmPin: ''
    });
    setChangePinError('');
    setShowOldPin(false);
    setShowNewPin(false);
    setShowConfirmPin(false);
    setIsChangePinModalOpen(true);
  };

  // Dedicated handler for changing PIN code: Old PIN -> Find existing doc -> Update in place
  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePinError('');

    const trimmedOldPin = changePinData.oldPin.trim();
    const trimmedNewPin = changePinData.newPin.trim();
    const trimmedConfirmPin = changePinData.confirmPin.trim();

    if (!trimmedOldPin || trimmedOldPin.length !== 6 || !/^\d{6}$/.test(trimmedOldPin)) {
      setChangePinError(
        isFr 
          ? "L'ancien code PIN doit comporter exactement 6 chiffres." 
          : "The old PIN code must be exactly 6 digits."
      );
      return;
    }

    if (!trimmedNewPin || trimmedNewPin.length !== 6 || !/^\d{6}$/.test(trimmedNewPin)) {
      setChangePinError(
        isFr 
          ? "Le nouveau code PIN doit comporter exactement 6 chiffres." 
          : "The new PIN code must be exactly 6 digits."
      );
      return;
    }

    if (trimmedNewPin !== trimmedConfirmPin) {
      setChangePinError(
        isFr 
          ? "Le nouveau code PIN et la confirmation ne correspondent pas." 
          : "The new PIN and confirmation do not match."
      );
      return;
    }

    if (trimmedOldPin === trimmedNewPin) {
      setChangePinError(
        isFr 
          ? "Le nouveau code PIN doit être différent de l'ancien code PIN." 
          : "The new PIN must be different from the old PIN."
      );
      return;
    }

    setIsChangingPin(true);

    try {
      // 1. Verify old PIN with projectCredentialsService
      const targetAdmin = targetPinAdmin 
        ? targetPinAdmin 
        : await projectCredentialsService.verifyPin(trimmedOldPin);

      if (!targetAdmin) {
        setChangePinError(
          isFr 
            ? "Ancien code PIN incorrect. Aucun compte correspondant n'a été trouvé." 
            : "Old PIN is incorrect. No matching account found."
        );
        setIsChangingPin(false);
        return;
      }

      // Restriction: Non-superadmin can only change Member PINs
      if (!canEditTarget(targetAdmin.role)) {
        setChangePinError(
          isFr 
            ? "Accès refusé : Seul un Super Admin peut modifier le PIN d'un compte Admin ou Super Admin." 
            : "Access denied: Only a Super Admin can change an Admin or Super Admin's PIN."
        );
        setIsChangingPin(false);
        return;
      }

      // 2. Check that the new PIN isn't already assigned to ANOTHER admin
      const isTaken = await projectCredentialsService.isPinTaken(trimmedNewPin, targetAdmin.id);
      if (isTaken) {
        setChangePinError(
          isFr 
            ? `Ce nouveau code PIN est déjà attribué à un autre compte.` 
            : `This new PIN is already assigned to another account.`
        );
        setIsChangingPin(false);
        return;
      }

      // 3. Update the matching document in Supabase
      const adminName = (targetAdmin as any).name_user || targetAdmin.nameUser || targetAdmin.name || 'Administrateur';
      if (targetAdmin.id && targetAdmin.id !== 'master-mike') {
        await projectCredentialsService.updateCredential(targetAdmin.id, {
          pin: trimmedNewPin,
        });
      } else {
        await projectCredentialsService.updatePin(adminName, trimmedNewPin);
      }

      // 4. Log to history
      try {
        await logCredentialAudit('pin_change', `Modification du code PIN de l'utilisateur ${adminName}`);
      } catch (logErr) {
        console.warn('History log error:', logErr);
      }

      setToastMessage({
        text: isFr 
          ? `Code PIN de "${adminName}" modifié avec succès ! Nouveau code actif.` 
          : `PIN code for "${adminName}" updated successfully! New PIN is active.`,
        type: 'success'
      });

      setIsChangePinModalOpen(false);
      setTargetPinAdmin(null);
      setChangePinData({ oldPin: '', newPin: '', confirmPin: '' });
      await fetchAdmins();
      setTimeout(() => setToastMessage(null), 5000);
    } catch (err: any) {
      setChangePinError(getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.PIN_UPDATE_ERROR : 'Error updating PIN code.'));
    } finally {
      setIsChangingPin(false);
    }
  };

  const handleNumericKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[a-zA-ZÀ-ÿ0-9\s'._-]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = sanitizeInput(formData.nameUser).trim().toUpperCase();

    if (!cleanName) {
      setFormError(isFr ? 'Veuillez renseigner un nom pour cet administrateur.' : 'Please enter a name for this administrator.');
      return;
    }

    if (!isValidName(cleanName)) {
      setFormError(isFr ? 'Le nom contient des caractères non autorisés.' : 'The name contains unauthorized characters.');
      return;
    }

    // Role restrictions checks
    if (isMember) {
      setFormError(isFr ? 'Action refusée.' : 'Action denied.');
      return;
    }
    if (!isSuperAdmin && normalizeAdminRole(formData.role) !== 'Member') {
      setFormError(isFr ? 'Seul un Super Admin peut attribuer le rôle Admin ou Super Admin.' : 'Only a Super Admin can assign the Admin or Super Admin role.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingAdmin && editingAdmin.id) {
        // Restriction check: Only Super Admin can edit Admin or Super Admin
        if (!canEditTarget(editingAdmin.role)) {
          setFormError(isFr ? 'Action refusée : Seul un Super Admin peut modifier un compte Admin ou Super Admin.' : 'Action denied: Only a Super Admin can edit an Admin or Super Admin account.');
          setIsSubmitting(false);
          return;
        }

        // Protection: Cannot demote the last Super Admin
        if ((editingAdmin.role === 'Super Admin' || editingAdmin.role === 'Supreme Admin') && formData.role !== 'Super Admin' && superAdminCount <= 1) {
          setFormError(isFr ? 'Impossible de rétrograder le dernier Super Admin du système.' : 'Cannot demote the last Super Admin in the system.');
          setIsSubmitting(false);
          return;
        }

        // UPDATE BOTH NAME AND ROLE in project_credentials
        await projectCredentialsService.updateCredential(editingAdmin.id, {
          name_user: cleanName,
          role: formData.role
        });

        // Audit log
        try {
          await logCredentialAudit('admin_update', `Modification de l'utilisateur ${cleanName} (Nouveau rôle: ${formData.role})`);
        } catch (logErr) {
          console.warn('History log error:', logErr);
        }

        setToastMessage({
          text: isFr 
            ? `Compte "${cleanName}" mis à jour avec succès (Rôle: ${formData.role}).` 
            : `Account "${cleanName}" updated successfully (Role: ${formData.role}).`,
          type: 'success'
        });
      } else {
        // Create new credential in project_credentials
        const trimmedPin = formData.pinCode.replace(/[^0-9]/g, '').trim();
        if (!trimmedPin || trimmedPin.length !== 6 || !/^\d{6}$/.test(trimmedPin)) {
          setFormError(isFr ? 'Le code PIN doit comporter exactement 6 chiffres numériques.' : 'The PIN code must be exactly 6 digits.');
          setIsSubmitting(false);
          return;
        }

        // Check PIN uniqueness against other admins
        const isTaken = await projectCredentialsService.isPinTaken(trimmedPin);
        if (isTaken) {
          setFormError(isFr ? `Ce code PIN est déjà attribué à un autre compte.` : `This PIN is already assigned to another account.`);
          setIsSubmitting(false);
          return;
        }

        await projectCredentialsService.createCredential({
          name_user: cleanName,
          pin: trimmedPin,
          role: formData.role,
        });

        // Audit log
        try {
          await logCredentialAudit('admin_create', `Création du compte utilisateur ${cleanName} (Rôle: ${formData.role})`);
        } catch (logErr) {
          console.warn('History log error:', logErr);
        }

        setToastMessage({
          text: isFr ? `Nouvel utilisateur "${cleanName}" ajouté avec succès (${formData.role}).` : `New user "${cleanName}" added successfully (${formData.role}).`,
          type: 'success'
        });
      }

      setIsModalOpen(false);
      await fetchAdmins();
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setFormError(getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.SAVE : 'Error saving administrator.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (admin: AdminCredential) => {
    if (!canEditTarget(admin.role)) {
      setToastMessage({
        text: isFr 
          ? "Action refusée : Seul un Super Admin peut supprimer un compte Admin ou Super Admin." 
          : "Action denied: Only a Super Admin can delete an Admin or Super Admin account.",
        type: 'error'
      });
      return;
    }

    // Protection: Cannot delete the last Super Admin
    if ((admin.role === 'Super Admin' || admin.role === 'Supreme Admin') && superAdminCount <= 1) {
      setToastMessage({
        text: isFr 
          ? "Protection Système : Impossible de supprimer le dernier Super Admin." 
          : "System Protection: Cannot delete the last Super Admin.",
        type: 'error'
      });
      return;
    }

    setDeletingAdmin(admin);
  };

  const handleConfirmDelete = async () => {
    if (!deletingAdmin) return;

    if (!canEditTarget(deletingAdmin.role)) {
      setToastMessage({
        text: isFr ? 'Seul un Super Admin peut supprimer un compte Admin ou Super Admin.' : 'Only a Super Admin can delete an Admin or Super Admin account.',
        type: 'error'
      });
      setDeletingAdmin(null);
      return;
    }

    if ((deletingAdmin.role === 'Super Admin' || deletingAdmin.role === 'Supreme Admin') && superAdminCount <= 1) {
      setToastMessage({
        text: isFr ? 'Impossible de supprimer le dernier Super Admin du système.' : 'Cannot delete the last Super Admin.',
        type: 'error'
      });
      setDeletingAdmin(null);
      return;
    }

    setIsDeleting(true);

    try {
      await projectCredentialsService.deleteCredential(deletingAdmin.id);

      try {
        await logCredentialAudit('admin_delete', `Suppression du compte ${deletingAdmin.nameUser} (Rôle: ${deletingAdmin.role})`);
      } catch (logErr) {
        console.warn('History log error:', logErr);
      }

      setToastMessage({
        text: isFr ? `Compte "${deletingAdmin.nameUser}" supprimé de project_credentials.` : `Account "${deletingAdmin.nameUser}" deleted from project_credentials.`,
        type: 'success'
      });
      setDeletingAdmin(null);
      await fetchAdmins();
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage({
        text: getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.DELETE_ADMIN : 'Error deleting administrator.'),
        type: 'error'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const togglePinVisibility = (id: string) => {
    setVisiblePins(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = (text: string, identifier: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(identifier);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!currentUserRole) {
    return (
      <div className="p-8 text-center text-rose-600 dark:text-rose-400 font-semibold bg-rose-50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-800">
        {isFr ? 'Session invalide. Veuillez vous reconnecter.' : 'Invalid session. Please log in again.'}
      </div>
    );
  }

  if (isMember) {
    return (
      <div className="p-8 text-center text-rose-600 dark:text-rose-400 font-semibold bg-rose-50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-800">
        {isFr ? 'Accès refusé : les Members ne peuvent pas gérer les comptes.' : 'Access denied: Members cannot manage admin credentials.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 max-w-md p-4 rounded-2xl text-white shadow-2xl flex items-center gap-3 border ${
              toastMessage.type === 'success' ? 'bg-emerald-600 border-emerald-400' : 'bg-red-600 border-red-400'
            }`}
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium">{toastMessage.text}</p>
            <button onClick={() => setToastMessage(null)} className="p-1 hover:bg-black/20 rounded-lg ml-auto text-white">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
              <Users className="w-7 h-7 text-[#110195] dark:text-[#FC9905]" />
              {isFr ? "Gestion des Administrateurs (project_credentials)" : "Admin Credentials Management"}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {admins.length} {isFr ? "comptes" : "accounts"}
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isFr 
              ? "Gérez les identifiants de la table project_credentials (id, name_user, pin, role) avec les restrictions par rôle." 
              : "Manage credentials in table project_credentials (id, name_user, pin, role) with role-based restrictions."}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {/* Toggle Role Restrictions Guide */}
          <button
            onClick={() => setShowRestrictionsGuide(!showRestrictionsGuide)}
            className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold border border-gray-200 dark:border-gray-700 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            title={isFr ? "Afficher les règles et restrictions des rôles" : "Show role restrictions"}
          >
            <Shield className="w-4 h-4 text-[#FC9905]" />
            <span>{isFr ? "Guide des Rôles" : "Role Guide"}</span>
          </button>

          {/* Primary "Changer de Code PIN" Button */}
          {(isSuperAdmin || isAdmin) && (
            <button
              onClick={() => handleOpenChangePinModal()}
              className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-[#FC9905] hover:from-amber-600 hover:to-amber-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{isFr ? "Changer un Code PIN" : "Change PIN"}</span>
            </button>
          )}

          {/* Add User Button */}
          {(isSuperAdmin || isAdmin) && (
            <button
              onClick={() => handleOpenAddModal(isSuperAdmin ? 'Admin' : 'Member')}
              className="px-4 py-2.5 bg-[#110195] hover:bg-blue-800 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isFr ? (isSuperAdmin ? "Ajouter un Utilisateur" : "Ajouter un Member") : (isSuperAdmin ? "Add User" : "Add Member")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Counts Summary Ribbon */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1E293B] rounded-2xl border border-amber-200/80 dark:border-amber-900/40 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">Super Admin</span>
              <span className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">{superAdminCount}</span>
            </div>
          </div>
          <span className="text-[11px] text-gray-400 hidden sm:inline">{isFr ? "Plein contrôle" : "Full access"}</span>
        </div>

        <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1E293B] rounded-2xl border border-blue-200/80 dark:border-blue-900/40 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">Admin</span>
              <span className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">{adminCount}</span>
            </div>
          </div>
          <span className="text-[11px] text-gray-400 hidden sm:inline">{isFr ? "Projets & Équipe" : "Projects & Team"}</span>
        </div>

        <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1E293B] rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Member</span>
              <span className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">{memberCount}</span>
            </div>
          </div>
          <span className="text-[11px] text-gray-400 hidden sm:inline">{isFr ? "Ajout terrain seul" : "Add-only"}</span>
        </div>
      </div>

      {/* Role Restrictions & Privileges Banner (Collapsible) */}
      <AnimatePresence>
        {showRestrictionsGuide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="p-5 rounded-2xl bg-gradient-to-br from-gray-900 via-[#110195]/95 to-slate-900 text-white shadow-xl border border-white/10 relative">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-400/20 text-[#FC9905] flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm tracking-wide text-white">
                      {isFr ? "Matrice des Rôles & Restrictions de Sécurité" : "Role Matrix & Security Restrictions"}
                    </h3>
                    <p className="text-[11px] text-gray-300">
                      {isFr 
                        ? `Connecté en tant que : ${currentSession?.nameUser || 'Admin'} (${currentUserRole})`
                        : `Logged in as: ${currentSession?.nameUser || 'Admin'} (${currentUserRole})`}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowRestrictionsGuide(false)}
                  className="p-1 text-gray-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                {/* Super Admin */}
                <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-xs border border-amber-400/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span className="font-bold text-amber-300 uppercase tracking-wider text-[11px]">Super Admin</span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-gray-200">
                    <li className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Contrôle absolu sur tous les comptes et tables." : "Absolute authority over all accounts & tables."}</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Peut créer/éditer/supprimer Super Admin, Admin et Member." : "Can create/edit/delete Super Admin, Admin & Member."}</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-amber-300">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Protection : Le dernier Super Admin ne peut pas être supprimé." : "Protection: The last Super Admin cannot be deleted."}</span>
                    </li>
                  </ul>
                </div>

                {/* Admin */}
                <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-xs border border-blue-400/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-400" />
                    <span className="font-bold text-blue-300 uppercase tracking-wider text-[11px]">Admin</span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-gray-200">
                    <li className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Gestion opérationnelle, audit logs et accès aux Paramètres." : "Operations management, audit logs & settings access."}</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Peut créer, modifier le PIN et supprimer les comptes Member uniquement." : "Can create, modify PIN, and delete Member accounts only."}</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-rose-300">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Restriction : Ne peut ni modifier ni supprimer Admin ou Super Admin, ni voir les PINs." : "Restriction: Cannot edit/delete Admin or Super Admin accounts, or reveal PINs."}</span>
                    </li>
                  </ul>
                </div>

                {/* Member */}
                <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-xs border border-emerald-400/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-emerald-300 uppercase tracking-wider text-[11px]">Member</span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-gray-200">
                    <li className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Peut uniquement ajouter de nouveaux projets sur le terrain." : "Can only add new operational projects."}</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-rose-300">
                      <X className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Restriction : Aucune modification ni suppression de projets." : "Restriction: No project edits or deletions permitted."}</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-rose-300">
                      <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>{isFr ? "Restriction : Accès aux Paramètres (/project/settings) refusé." : "Restriction: Access to /project/settings is strictly denied."}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Control / Search Card */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? "Rechercher par nom_user, PIN, rôle ou id..." : "Search by name_user, PIN, role or id..."}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-[#110195] outline-none text-gray-900 dark:text-white"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="text-xs font-semibold text-gray-500">
              {filteredAdmins.length} {isFr ? "résultat(s)" : "result(s)"} / {admins.length} total
            </span>
            <button
              onClick={() => fetchAdmins(true)}
              disabled={isRefreshing}
              className="p-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 disabled:opacity-50 cursor-pointer transition-colors"
              title={isFr ? "Actualiser les données de project_credentials" : "Refresh project_credentials"}
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Admins Grid / Table with Explicit Columns: id, name_user, pin, role, actions */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#FC9905] animate-spin" />
            <p className="text-sm font-medium text-gray-500">{isFr ? "Chargement des identifiants (project_credentials)..." : "Loading credentials..."}</p>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <Users className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-3" />
            <h4 className="text-base font-bold text-gray-900 dark:text-white mb-1">
              {isFr ? "Aucun identifiant trouvé" : "No credentials found"}
            </h4>
            <p className="text-xs text-gray-500 mb-4">
              {isFr ? "Aucun compte ne correspond à votre filtre de recherche." : "No accounts match your search filter."}
            </p>
            {(isSuperAdmin || isAdmin) && (
              <button
                onClick={() => handleOpenAddModal(isSuperAdmin ? 'Admin' : 'Member')}
                className="px-4 py-2 bg-[#110195] text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isFr ? (isSuperAdmin ? "Ajouter un Utilisateur" : "Ajouter un Member") : (isSuperAdmin ? "Add User" : "Add Member")}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 text-xs uppercase font-semibold">
                <tr>
                  <th className="px-5 py-4 w-40">
                    <span className="font-mono text-gray-500 dark:text-gray-400">id</span>
                    <span className="ml-1 text-[10px] text-gray-400">(UUID)</span>
                  </th>
                  <th className="px-5 py-4">
                    <span className="font-mono text-gray-500 dark:text-gray-400">name_user</span>
                    <span className="ml-1 text-[10px] text-gray-400">({isFr ? "Nom / Utilisateur" : "Name / User"})</span>
                  </th>
                  <th className="px-5 py-4">
                    <span className="font-mono text-gray-500 dark:text-gray-400">pin</span>
                    <span className="ml-1 text-[10px] text-gray-400">({isFr ? "Code 6 chiffres" : "6 digits"})</span>
                  </th>
                  <th className="px-5 py-4">
                    <span className="font-mono text-gray-500 dark:text-gray-400">role</span>
                    <span className="ml-1 text-[10px] text-gray-400">({isFr ? "Privilèges" : "Permissions"})</span>
                  </th>
                  <th className="px-5 py-4 text-right">{isFr ? "Actions" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredAdmins.map((admin) => {
                  const isVisible = !!visiblePins[admin.id];
                  const isItemSuperAdmin = admin.role === 'Super Admin' || admin.role === 'Supreme Admin';
                  const isItemMember = admin.role === 'Member' || admin.role === 'member' || admin.role === 'admin - 1';
                  const currentPin = admin.pinCode || admin.pin || '';

                  // Restrictions evaluation for this item based on the active user session
                  const canEditThisUser = canEditTarget(admin.role);
                  const canDeleteThisUser = canEditTarget(admin.role) && (!isItemSuperAdmin || superAdminCount > 1);
                  const canChangePinThisUser = canEditTarget(admin.role);

                  return (
                    <tr key={admin.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                      {/* Column 1: id (Unique Credential ID with Copy) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span 
                            title={admin.id}
                            className="font-mono text-xs px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold border border-gray-200/80 dark:border-gray-700/80"
                          >
                            {admin.id.length > 13 
                              ? `${admin.id.substring(0, 6)}...${admin.id.substring(admin.id.length - 4)}` 
                              : admin.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(admin.id, `id-${admin.id}`)}
                            className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                            title={isFr ? "Copier l'UUID complet" : "Copy full UUID"}
                          >
                            {copiedId === `id-${admin.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Column 2: name_user (Name and User Initial) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white shadow-xs ${
                            isItemSuperAdmin 
                              ? 'bg-gradient-to-br from-amber-500 to-orange-600' 
                              : isItemMember
                                ? 'bg-gradient-to-br from-emerald-600 to-teal-700'
                                : 'bg-gradient-to-br from-[#110195] to-blue-700'
                          }`}>
                            {admin.nameUser.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-gray-900 dark:text-white block text-sm">
                              {admin.nameUser}
                            </span>
                            <span className="text-[11px] text-gray-400">
                              {admin.createdAt ? new Date(admin.createdAt).toLocaleDateString() : 'Actif'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Column 3: pin (PIN Code with reveal/hide & copy — Super Admin only) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono font-bold text-sm tracking-widest text-gray-900 dark:text-white min-w-[90px] text-center flex items-center justify-center">
                            {isSuperAdmin && isVisible ? currentPin || '••••••' : '••••••'}
                          </div>

                          {isSuperAdmin && (
                            <>
                              {/* Reveal PIN button */}
                              <button
                                type="button"
                                onClick={() => togglePinVisibility(admin.id)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                                title={isVisible ? (isFr ? "Masquer le PIN" : "Hide PIN") : (isFr ? "Afficher le PIN" : "Show PIN")}
                              >
                                {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>

                              {/* Copy PIN button */}
                              <button
                                type="button"
                                onClick={() => copyToClipboard(currentPin, `pin-${admin.id}`)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                                title={isFr ? "Copier le code PIN" : "Copy PIN"}
                              >
                                {copiedId === `pin-${admin.id}` ? (
                                  <Check className="w-4 h-4 text-emerald-500" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Column 4: role (Super Admin, Admin, Member) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {isItemSuperAdmin ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-xs">
                            <Crown className="w-3.5 h-3.5 text-amber-600" />
                            Super Admin
                          </span>
                        ) : isItemMember ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                            <Users className="w-3.5 h-3.5 text-emerald-600" />
                            Member
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                            Admin
                          </span>
                        )}
                      </td>

                      {/* Column 5: Actions (Changer PIN, Modifier, Supprimer) */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {canChangePinThisUser && (
                            <button
                              onClick={() => handleOpenChangePinModal(admin, currentPin)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50 border border-amber-200/60 dark:border-amber-800/40"
                              title={isFr ? "Modifier le code PIN de cet utilisateur" : "Change user PIN"}
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                              <span>{isFr ? "Changer PIN" : "Change PIN"}</span>
                            </button>
                          )}

                          {canEditThisUser && (
                            <button
                              onClick={() => handleOpenEditModal(admin)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer text-blue-700 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 border border-blue-200/60 dark:border-blue-800/40"
                              title={isFr ? "Modifier le nom et le rôle" : "Edit name and role"}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{isFr ? "Modifier" : "Edit"}</span>
                            </button>
                          )}

                          {canEditThisUser && (
                            <button
                              onClick={() => handleRequestDelete(admin)}
                              disabled={!canDeleteThisUser}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                                canDeleteThisUser
                                  ? 'cursor-pointer text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50 border border-rose-200/60 dark:border-rose-800/40'
                                  : 'text-gray-400 bg-gray-100 dark:bg-gray-800/50 cursor-not-allowed opacity-50'
                              }`}
                              title={
                                isItemSuperAdmin && superAdminCount <= 1
                                  ? (isFr ? "Impossible de supprimer le dernier Super Admin" : "Cannot delete the last Super Admin")
                                  : (isFr ? "Supprimer de project_credentials" : "Delete credential")
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isFr ? "Supprimer" : "Delete"}</span>
                            </button>
                          )}

                          {!canEditThisUser && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800/60">
                              <Lock className="w-3 h-3" />
                              <span>{isFr ? "Protégé" : "Protected"}</span>
                            </span>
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

      {/* DEDICATED MODAL: CHANGER DE CODE PIN (Ancien PIN -> Nouveau PIN -> Modifie dans project_credentials) */}
      <AnimatePresence>
        {isChangePinModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-amber-200 dark:border-amber-800/60 w-full max-w-md overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-transparent to-transparent">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {isFr ? "Changer de Code PIN" : "Change PIN Code"}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {targetPinAdmin
                        ? (isFr ? `Pour le compte : ${targetPinAdmin.nameUser}` : `For account: ${targetPinAdmin.nameUser}`)
                        : (isFr ? "Mise à jour via l'ancien code PIN" : "Update via current PIN")}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsChangePinModalOpen(false)}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleChangePinSubmit} className="p-5 space-y-4">
                {changePinError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{changePinError}</span>
                  </div>
                )}

                {/* Old PIN Input */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    {isFr ? "Ancien Code PIN (Actuel) *" : "Current Old PIN *"}
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showOldPin ? "text" : "password"}
                      inputMode="numeric"
                      required
                      autoFocus={!targetPinAdmin}
                      maxLength={6}
                      value={changePinData.oldPin}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => setChangePinData({ ...changePinData, oldPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                      placeholder="6 chiffres"
                      className="w-full pl-10 pr-10 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-amber-500 text-gray-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOldPin(!showOldPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {showOldPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* New PIN Input */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    {isFr ? "Nouveau Code PIN (6 chiffres) *" : "New PIN Code (6 digits) *"}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showNewPin ? "text" : "password"}
                      inputMode="numeric"
                      required
                      autoFocus={!!targetPinAdmin}
                      maxLength={6}
                      value={changePinData.newPin}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => setChangePinData({ ...changePinData, newPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                      placeholder="6 chiffres uniques"
                      className="w-full pl-10 pr-10 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-amber-500 text-gray-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPin(!showNewPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm New PIN Input */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    {isFr ? "Confirmer le Nouveau Code PIN *" : "Confirm New PIN *"}
                  </label>
                  <div className="relative">
                    <CheckCircle2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showConfirmPin ? "text" : "password"}
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={changePinData.confirmPin}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => setChangePinData({ ...changePinData, confirmPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                      placeholder="Répétez le code"
                      className="w-full pl-10 pr-10 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-amber-500 text-gray-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPin(!showConfirmPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {showConfirmPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => setIsChangePinModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 rounded-xl cursor-pointer"
                  >
                    {isFr ? "Annuler" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPin || changePinData.oldPin.length !== 6 || changePinData.newPin.length !== 6 || changePinData.confirmPin.length !== 6}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-[#FC9905] hover:from-amber-600 hover:to-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 disabled:opacity-50 shadow-md cursor-pointer"
                  >
                    {isChangingPin ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>{isFr ? "Mettre à jour le PIN" : "Update PIN"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Admin Modal (Modifies name_user and role) */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-md overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    editingAdmin
                      ? 'bg-blue-500/10 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                      : 'bg-[#110195]/10 dark:bg-blue-900/30 text-[#110195] dark:text-blue-400'
                  }`}>
                    {editingAdmin ? <Edit3 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {editingAdmin 
                        ? (isFr ? "Modifier l'Identifiant (project_credentials)" : "Edit Credential") 
                        : (isFr ? "Ajouter un Identifiant (project_credentials)" : "Add Credential")}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {editingAdmin 
                        ? (isFr ? "Mise à jour de name_user et du role" : "Update name_user and role") 
                        : (isFr ? "Enregistre id, name_user, pin et role" : "Saves id, name_user, pin and role")}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveAdmin} className="p-5 space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Target ID preview if editing */}
                {editingAdmin && (
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                      id (UUID)
                    </label>
                    <div className="px-3.5 py-2 bg-gray-100 dark:bg-gray-800 rounded-xl font-mono text-xs text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                      {editingAdmin.id}
                    </div>
                  </div>
                )}

                {/* Name Input (name_user) */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    {isFr ? "Nom / name_user *" : "User Name / name_user *"}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={50}
                    value={formData.nameUser}
                    onKeyDown={handleNameKeyDown}
                    onChange={(e) => setFormData({ ...formData, nameUser: filterAllowedInput(e.target.value, 'name').slice(0, 50) })}
                    placeholder="ex: JOHN DOE"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold uppercase outline-none focus:ring-2 focus:ring-[#110195] text-gray-900 dark:text-white"
                  />
                </div>

                {/* Role selection (role column) */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    {isFr ? "Rôle / role *" : "Role Level / role *"}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {/* Member */}
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, role: 'Member' })}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        formData.role === 'Member'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                          : 'bg-gray-50 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700'
                      }`}
                    >
                      <Users className="w-4 h-4 text-emerald-600" />
                      <span>Member</span>
                    </button>

                    {/* Admin (Restricted if current user is not Super Admin) */}
                    <button
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => {
                        if (isSuperAdmin) setFormData({ ...formData, role: 'Admin' });
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                        !isSuperAdmin
                          ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-400'
                          : formData.role === 'Admin'
                            ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 ring-2 ring-blue-500/20 cursor-pointer'
                            : 'bg-gray-50 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 cursor-pointer'
                      }`}
                      title={!isSuperAdmin ? (isFr ? "Attribution réservée au Super Admin" : "Only Super Admin can assign this role") : undefined}
                    >
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      <span>Admin</span>
                    </button>

                    {/* Super Admin (Restricted if current user is not Super Admin) */}
                    <button
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => {
                        if (isSuperAdmin) setFormData({ ...formData, role: 'Super Admin' });
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                        !isSuperAdmin
                          ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-400'
                          : formData.role === 'Super Admin'
                            ? 'bg-amber-50 border-amber-500 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 ring-2 ring-amber-500/20 cursor-pointer'
                            : 'bg-gray-50 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 cursor-pointer'
                      }`}
                      title={!isSuperAdmin ? (isFr ? "Attribution réservée au Super Admin" : "Only Super Admin can assign this role") : undefined}
                    >
                      <Crown className="w-4 h-4 text-amber-600" />
                      <span>Super Admin</span>
                    </button>
                  </div>
                  {!isSuperAdmin && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {isFr ? "Seul un Super Admin peut attribuer les rôles Admin ou Super Admin." : "Only a Super Admin can assign Admin or Super Admin roles."}
                    </p>
                  )}
                </div>

                {/* Initial PIN code (Only when creating a new record) */}
                {!editingAdmin ? (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      {isFr ? "Code PIN Initial (pin - 6 chiffres) *" : "Initial PIN Code (pin - 6 digits) *"}
                    </label>
                    <div className="relative">
                      <Key className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={formData.pinCode}
                        onKeyDown={handleNumericKeyDown}
                        onChange={(e) => setFormData({ ...formData, pinCode: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                        placeholder="ex: 202608"
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#110195] text-gray-900 dark:text-white"
                      />
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">
                      {isFr ? "Ce code sera enregistré dans la colonne 'pin' de la table project_credentials." : "This PIN will be stored in 'pin' column of project_credentials."}
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
                        {isFr ? "Code PIN de Sécurité" : "Security PIN"}
                      </span>
                      <span className="text-[11px] text-gray-500 font-mono">
                        {editingAdmin.pinCode ? `${editingAdmin.pinCode.slice(0, 2)}••••` : '••••••'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const currentPin = editingAdmin.pinCode || editingAdmin.pin || '';
                        setIsModalOpen(false);
                        handleOpenChangePinModal(editingAdmin, currentPin);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200/80 flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span>{isFr ? "Modifier le PIN" : "Edit PIN"}</span>
                    </button>
                  </div>
                )}

                <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 rounded-xl cursor-pointer"
                  >
                    {isFr ? "Annuler" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !formData.nameUser.trim() || (!editingAdmin && formData.pinCode.length !== 6)}
                    className="px-4 py-2 bg-[#110195] hover:bg-blue-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 disabled:opacity-50 shadow-md cursor-pointer"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>
                      {editingAdmin 
                        ? (isFr ? "Mettre à jour" : "Save Changes") 
                        : (isFr ? "Enregistrer l'Admin" : "Save Credential")}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-red-200 dark:border-red-900/50 w-full max-w-md overflow-hidden p-6"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center mb-4">
                <Trash2 className="w-6 h-6" />
              </div>

              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                {isFr ? "Supprimer de project_credentials ?" : "Delete from project_credentials?"}
              </h3>

              <div className="p-3 bg-gray-50 dark:bg-gray-800/80 rounded-xl mb-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-400">id :</span>
                  <span className="font-mono text-gray-700 dark:text-gray-300 font-semibold">{deletingAdmin.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">name_user :</span>
                  <span className="font-bold text-gray-900 dark:text-white">{deletingAdmin.nameUser}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">role :</span>
                  <span className="font-semibold text-blue-600">{deletingAdmin.role}</span>
                </div>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
                {isFr 
                  ? `Cette action supprimera définitivement cet identifiant de la table project_credentials. Le code PIN associé ne permettra plus de s'authentifier.`
                  : `This action will permanently delete this credential from project_credentials. The associated PIN code will no longer authenticate.`}
              </p>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeletingAdmin(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  {isFr ? "Annuler" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-md"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>{isFr ? "Supprimer définitivement" : "Delete Forever"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
