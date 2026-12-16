// src/components/admin/attendance/settings/AttendanceAdminTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  KeyRound,
  Key,
  Check,
  Copy,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Crown,
  Lock,
  X,
  RefreshCw,
} from 'lucide-react';
import { projectCredentialsService, Credential } from '../../../../services/projectCredentialsService';
import { auditService } from '../../../../services/auditService';
import { ensureDefaultCredentials } from '../../../../utils/seedCredentials';
import { AdminRole } from '../../../../types/settings';
import { filterAllowedInput, isValidName, sanitizeInput } from '../../../../utils/security';

interface AttendanceAdminTabProps {
  adminName: string;
  isSuperAdmin: boolean;
}

const normalizeRole = (role?: string | null): 'Super Admin' | 'Admin' | 'Member' => {
  const low = String(role || '').trim().toLowerCase();
  if (['super admin', 'supreme admin', 'superadmin', 'principal', 'supreme'].includes(low)) return 'Super Admin';
  if (low === 'admin' || low === 'super') return 'Admin';
  return 'Member';
};

export default function AttendanceAdminTab({ adminName, isSuperAdmin }: AttendanceAdminTabProps) {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<Credential | null>(null);
  const [formData, setFormData] = useState<{ nameUser: string; pinCode: string; role: AdminRole }>({
    nameUser: '',
    pinCode: '',
    role: 'Member',
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Change PIN modal
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [targetPinCred, setTargetPinCred] = useState<Credential | null>(null);
  const [pinData, setPinData] = useState({ oldPin: '', newPin: '', confirmPin: '' });
  const [pinError, setPinError] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);

  // Delete modal
  const [deletingCred, setDeletingCred] = useState<Credential | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const showToast = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  };

  const load = async () => {
    setLoading(true);
    try {
      await ensureDefaultCredentials();
      const all = await projectCredentialsService.getAllCredentials();
      setCredentials(all || []);
    } catch (err: any) {
      console.error('Error loading credentials:', err);
      showToast('error', err?.message || 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const superAdminCount = useMemo(
    () => credentials.filter((c) => normalizeRole(c.role) === 'Super Admin').length,
    [credentials]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return credentials;
    return credentials.filter((c) => {
      const name = (c.name_user || c.nameUser || '').toLowerCase();
      const role = String(c.role || '').toLowerCase();
      const pinMatch = isSuperAdmin && String(c.pin || c.pinCode || '').includes(searchQuery.trim());
      return name.includes(q) || role.includes(q) || pinMatch;
    });
  }, [credentials, searchQuery, isSuperAdmin]);

  const canModifyTarget = (targetRole: string): boolean => {
    if (isSuperAdmin) return true;
    return normalizeRole(targetRole) === 'Member';
  };

  const toggleReveal = (id: string) => {
    if (!isSuperAdmin) return;
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyPin = (pin: string, id: string) => {
    if (!isSuperAdmin) return;
    navigator.clipboard.writeText(pin);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenAdd = () => {
    setEditingCred(null);
    setFormData({
      nameUser: '',
      pinCode: '',
      role: isSuperAdmin ? 'Admin' : 'Member',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cred: Credential) => {
    if (!canModifyTarget(cred.role)) {
      showToast('error', 'Action refusée : seul un Super Admin peut modifier ce compte.');
      return;
    }
    setEditingCred(cred);
    setFormData({
      nameUser: cred.name_user || cred.nameUser || '',
      pinCode: cred.pin || cred.pinCode || '',
      role: normalizeRole(cred.role) as AdminRole,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = sanitizeInput(formData.nameUser).trim().toUpperCase();
    if (!cleanName || !isValidName(cleanName)) {
      setFormError('Veuillez saisir un nom valide.');
      return;
    }

    if (!isSuperAdmin && normalizeRole(formData.role) !== 'Member') {
      setFormError('En tant que Admin, vous pouvez uniquement créer ou gérer des comptes Member.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingCred) {
        if (!canModifyTarget(editingCred.role)) {
          setFormError('Action refusée.');
          setIsSaving(false);
          return;
        }
        if (
          normalizeRole(editingCred.role) === 'Super Admin' &&
          normalizeRole(formData.role) !== 'Super Admin' &&
          superAdminCount <= 1
        ) {
          setFormError('Impossible de rétrograder le dernier Super Admin.');
          setIsSaving(false);
          return;
        }

        await projectCredentialsService.updateCredential(editingCred.id, {
          name_user: cleanName,
          role: formData.role,
        });

        try {
          await auditService.log(adminName, 'attendance_admin_update', {
            target: cleanName,
            role: formData.role,
          });
        } catch {}

        showToast('success', `Compte "${cleanName}" mis à jour.`);
      } else {
        const cleanPin = formData.pinCode.replace(/[^0-9]/g, '').trim();
        if (!/^\d{6}$/.test(cleanPin)) {
          setFormError('Le code PIN doit comporter exactement 6 chiffres.');
          setIsSaving(false);
          return;
        }

        const isTaken = await projectCredentialsService.isPinTaken(cleanPin);
        if (isTaken) {
          setFormError('Ce code PIN est déjà utilisé par un autre compte.');
          setIsSaving(false);
          return;
        }

        await projectCredentialsService.createCredential({
          name_user: cleanName,
          pin: cleanPin,
          role: formData.role,
        });

        try {
          await auditService.log(adminName, 'attendance_admin_create', {
            target: cleanName,
            role: formData.role,
          });
        } catch {}

        showToast('success', `Compte "${cleanName}" créé avec succès (${formData.role}).`);
      }

      setIsModalOpen(false);
      await load();
    } catch (err: any) {
      setFormError(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenPinModal = (cred: Credential) => {
    if (!canModifyTarget(cred.role)) {
      showToast('error', 'Action refusée : seul un Super Admin peut modifier ce PIN.');
      return;
    }
    setTargetPinCred(cred);
    setPinData({
      oldPin: isSuperAdmin ? cred.pin || cred.pinCode || '' : '',
      newPin: '',
      confirmPin: '',
    });
    setPinError('');
    setIsPinModalOpen(true);
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPinCred) return;
    setPinError('');

    const oldPin = pinData.oldPin.trim();
    const newPin = pinData.newPin.trim();
    const confirmPin = pinData.confirmPin.trim();

    if (!/^\d{6}$/.test(oldPin) || !/^\d{6}$/.test(newPin)) {
      setPinError('Les codes PIN doivent contenir exactement 6 chiffres.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Les deux nouveaux PIN ne correspondent pas.');
      return;
    }
    if (oldPin !== (targetPinCred.pin || targetPinCred.pinCode || '')) {
      setPinError('Ancien code PIN incorrect.');
      return;
    }
    if (!canModifyTarget(targetPinCred.role)) {
      setPinError('Action refusée.');
      return;
    }

    setIsChangingPin(true);
    try {
      const taken = await projectCredentialsService.isPinTaken(newPin, targetPinCred.id);
      if (taken) {
        setPinError('Ce code PIN est déjà attribué.');
        setIsChangingPin(false);
        return;
      }

      const name = targetPinCred.name_user || targetPinCred.nameUser || 'Admin';
      if (targetPinCred.id !== 'master-mike') {
        await projectCredentialsService.updateCredential(targetPinCred.id, { pin: newPin });
      } else {
        await projectCredentialsService.updatePin(name, newPin);
      }

      try {
        await auditService.log(adminName, 'attendance_admin_pin_change', { target: name });
      } catch {}

      showToast('success', `PIN de "${name}" modifié avec succès.`);
      setIsPinModalOpen(false);
      setTargetPinCred(null);
      await load();
    } catch (err: any) {
      setPinError(err?.message || 'Erreur lors du changement de PIN.');
    } finally {
      setIsChangingPin(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCred) return;
    if (!canModifyTarget(deletingCred.role)) {
      showToast('error', 'Action refusée.');
      setDeletingCred(null);
      return;
    }
    if (normalizeRole(deletingCred.role) === 'Super Admin' && superAdminCount <= 1) {
      showToast('error', 'Impossible de supprimer le dernier Super Admin.');
      setDeletingCred(null);
      return;
    }

    setIsDeleting(true);
    try {
      await projectCredentialsService.deleteCredential(deletingCred.id);
      const name = deletingCred.name_user || deletingCred.nameUser || 'Admin';
      try {
        await auditService.log(adminName, 'attendance_admin_delete', { target: name, role: deletingCred.role });
      } catch {}
      showToast('success', `Compte "${name}" supprimé.`);
      setDeletingCred(null);
      await load();
    } catch (err: any) {
      showToast('error', err?.message || 'Erreur lors de la suppression.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{feedback.message}</span>
        </div>
      )}

      {/* Info Banner */}
      <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <strong>Gestion des identifiants (project_credentials)</strong> — Ces comptes contrôlent l'accès aux
          paramètres via PIN personnel.
          {!isSuperAdmin && (
            <span className="block mt-1 text-amber-700 dark:text-amber-300 font-semibold">
              En tant qu'Admin, vous pouvez uniquement créer, modifier ou supprimer les comptes Member (les PINs restent masqués).
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-4 py-2.5 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isSuperAdmin ? 'Ajouter un Utilisateur' : 'Ajouter un Member'}</span>
        </button>
      </div>

      {/* Search bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-4 border border-gray-200 dark:border-gray-800 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isSuperAdmin ? 'Rechercher par nom, PIN ou rôle...' : 'Rechercher par nom ou rôle...'}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-300 cursor-pointer disabled:opacity-50"
          title="Actualiser"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#FC9905]" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="py-3 px-4 text-left">Nom</th>
                  <th className="py-3 px-4 text-left">PIN</th>
                  <th className="py-3 px-4 text-left">Rôle</th>
                  <th className="py-3 px-4 text-left">Créé</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map((cred) => {
                  const name = cred.name_user || cred.nameUser || 'N/A';
                  const pin = cred.pin || cred.pinCode || '';
                  const role = normalizeRole(cred.role);
                  const id = cred.id;
                  const isRevealed = isSuperAdmin && revealedIds.has(id);
                  const editable = canModifyTarget(cred.role);
                  const deletable = editable && (role !== 'Super Admin' || superAdminCount > 1);

                  return (
                    <tr key={id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-4 font-semibold text-gray-900 dark:text-white">{name}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800">
                            {isRevealed ? pin : '••••••'}
                          </span>
                          {isSuperAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleReveal(id)}
                                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                                title={isRevealed ? 'Masquer le PIN' : 'Afficher le PIN'}
                              >
                                {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => copyPin(pin, id)}
                                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                                title="Copier le PIN"
                              >
                                {copiedId === id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            role === 'Super Admin'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : role === 'Admin'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {role === 'Super Admin' ? (
                            <Crown className="w-3 h-3" />
                          ) : role === 'Admin' ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <Users className="w-3 h-3" />
                          )}
                          {role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500">
                        {cred.created_at ? new Date(cred.created_at).toLocaleDateString('fr-FR') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {editable ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenPinModal(cred)}
                              className="px-2 py-1 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>PIN</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(cred)}
                              className="px-2 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={!deletable}
                              onClick={() => deletable && setDeletingCred(cred)}
                              className={`px-2 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                                deletable
                                  ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer'
                                  : 'text-gray-400 bg-gray-100 dark:bg-gray-800 cursor-not-allowed opacity-50'
                              }`}
                              title={!deletable ? 'Impossible de supprimer le dernier Super Admin' : 'Supprimer'}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800">
                            <Lock className="w-3 h-3" />
                            Protégé
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {editingCred ? 'Modifier le compte' : 'Ajouter un compte'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  value={formData.nameUser}
                  onChange={(e) =>
                    setFormData({ ...formData, nameUser: filterAllowedInput(e.target.value, 'name').slice(0, 50) })
                  }
                  placeholder="ex: JOHN DOE"
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold uppercase outline-none focus:ring-2 focus:ring-[#110195]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Rôle *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Member', 'Admin', 'Super Admin'] as AdminRole[]).map((roleOpt) => {
                    const disabled = !isSuperAdmin && roleOpt !== 'Member';
                    return (
                      <button
                        key={roleOpt}
                        type="button"
                        disabled={disabled}
                        onClick={() => !disabled && setFormData({ ...formData, role: roleOpt })}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-400'
                            : formData.role === roleOpt
                            ? 'bg-[#110195]/10 border-[#110195] text-[#110195] dark:text-white cursor-pointer'
                            : 'bg-gray-50 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 cursor-pointer'
                        }`}
                      >
                        {roleOpt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!editingCred && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Code PIN Initial (6 chiffres) *
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={formData.pinCode}
                      onChange={(e) =>
                        setFormData({ ...formData, pinCode: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })
                      }
                      placeholder="••••••"
                      className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#110195]"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !formData.nameUser.trim() || (!editingCred && formData.pinCode.length !== 6)}
                  className="px-4 py-2 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl text-xs font-bold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Enregistrer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change PIN Modal */}
      {isPinModalOpen && targetPinCred && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Changer le PIN — {targetPinCred.name_user || targetPinCred.nameUser}
              </h3>
              <button onClick={() => setIsPinModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleChangePin} className="p-5 space-y-4">
              {pinError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pinError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Ancien PIN *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinData.oldPin}
                  onChange={(e) => setPinData({ ...pinData, oldPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl font-mono text-sm tracking-widest outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Nouveau PIN (6 chiffres) *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinData.newPin}
                  onChange={(e) => setPinData({ ...pinData, newPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl font-mono text-sm tracking-widest outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Confirmer le nouveau PIN *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinData.confirmPin}
                  onChange={(e) => setPinData({ ...pinData, confirmPin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl font-mono text-sm tracking-widest outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={
                    isChangingPin ||
                    pinData.oldPin.length !== 6 ||
                    pinData.newPin.length !== 6 ||
                    pinData.confirmPin.length !== 6
                  }
                  className="px-4 py-2 bg-[#FC9905] hover:bg-[#e68a00] text-white rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {isChangingPin ? 'Mise à jour...' : 'Mettre à jour'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCred && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-rose-200 dark:border-rose-900/50 w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Supprimer {deletingCred.name_user || deletingCred.nameUser} ?
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-300 mb-5">
              Cet identifiant sera définitivement supprimé de la table project_credentials.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCred(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
