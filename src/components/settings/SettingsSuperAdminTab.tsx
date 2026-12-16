import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { projectCredentialsService } from '../../services/projectCredentialsService';
import { projectHistoryService } from '../../services/projectHistoryService';
import { 
  ShieldAlert, 
  ShieldCheck, 
  Crown, 
  Users, 
  Search, 
  CheckCircle2, 
  RotateCw, 
  Loader2, 
  Sparkles, 
  Lock, 
  ArrowRightLeft,
  X,
  Check,
  Shield,
  HelpCircle,
  UserCheck
} from 'lucide-react';
import { useLanguage } from '../../LanguageContext';
import { ensureDefaultCredentials } from '../../utils/seedCredentials';
import { AdminCredential, AdminRole } from '../../types/settings';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';

export default function SettingsSuperAdminTab() {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [admins, setAdmins] = useState<AdminCredential[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    initAndFetch();
  }, []);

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
        // Normalize legacy 'Super' to 'Admin'
        if (role === 'Super') {
          role = 'Admin';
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
    } catch (err: any) {
      setToastMessage({
        text: getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.LOAD_ADMINS : 'Failed to load administrators.'),
        type: 'error'
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const filteredAdmins = useMemo(() => {
    return admins.filter(a => {
      const nameMatch = (a.nameUser || '').toLowerCase().includes(searchQuery.toLowerCase());
      const roleMatch = (a.role || '').toLowerCase().includes(searchQuery.toLowerCase());
      return nameMatch || roleMatch;
    });
  }, [admins, searchQuery]);

  const superAdminCount = admins.filter(a => a.role === 'Super Admin' || a.role === 'Supreme Admin').length;
  const adminCount = admins.filter(a => a.role === 'Admin').length;
  const memberCount = admins.filter(a => a.role === 'Member' || a.role === 'member' || a.role === 'admin - 1').length;

  const handleRoleChange = async (admin: AdminCredential, newRole: AdminRole) => {
    if (admin.role === newRole) return;
    setUpdatingId(admin.id);

    try {
      await projectCredentialsService.updateRole(admin.id, newRole);
      const session = (() => {
        try { return JSON.parse(sessionStorage.getItem('project_session') || '{}'); } catch { return {}; }
      })();
      await projectHistoryService.log({
        action_type: 'update',
        action_description: `Modification du rôle de "${admin.nameUser}" : "${admin.role}" -> "${newRole}"`,
        performed_by: session?.nameUser || 'Super Admin',
        before_data: { nameUser: admin.nameUser, role: admin.role },
        after_data: { nameUser: admin.nameUser, role: newRole },
      });

      setAdmins(prev => prev.map(a => a.id === admin.id ? { ...a, role: newRole } : a));

      setToastMessage({
        text: isFr 
          ? `Rôle de "${admin.nameUser}" modifié en "${newRole}".`
          : `Role of "${admin.nameUser}" updated to "${newRole}".`,
        type: 'success'
      });

      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage({
        text: getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.UPDATE : "Failed to update role."),
        type: 'error'
      });
    } finally {
      setUpdatingId(null);
    }
  };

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

      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-indigo-500/5 dark:from-amber-950/40 dark:via-orange-950/20 dark:to-indigo-950/20 border border-amber-200 dark:border-amber-800/60 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-lg shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:text-amber-300 px-2 py-0.5 rounded-md">
                  {isFr ? "Contrôle Suprême" : "Supreme Access"}
                </span>
                <span className="text-xs text-gray-500">• {admins.length} {isFr ? "administrateurs au total" : "administrators total"}</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {isFr ? "Gestion des Rôles : Admin, Super Admin & Member" : "Role Management: Admin, Super Admin & Member"}
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1 max-w-2xl">
                {isFr 
                  ? "Attribuez ou modifiez les privilèges de chaque administrateur en basculant directement entre les rôles 'Member', 'Admin' et 'Super Admin'." 
                  : "Elevate or adjust permissions by switching any administrator between 'Member', 'Admin', and 'Super Admin' roles."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-center shadow-xs">
              <span className="text-[10px] font-bold text-amber-600 uppercase block">Super Admin</span>
              <span className="text-xl font-extrabold text-gray-900 dark:text-white">{superAdminCount}</span>
            </div>
            <div className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-center shadow-xs">
              <span className="text-[10px] font-bold text-blue-600 uppercase block">Admin</span>
              <span className="text-xl font-extrabold text-gray-900 dark:text-white">{adminCount}</span>
            </div>
            <div className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-center shadow-xs">
              <span className="text-[10px] font-bold text-emerald-600 uppercase block">Member</span>
              <span className="text-xl font-extrabold text-gray-900 dark:text-white">{memberCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Permissions Matrix Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Member Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#1E293B] border border-emerald-100 dark:border-emerald-900/40 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                {isFr ? "Rôle : MEMBER" : "Role: MEMBER"}
              </h3>
              <p className="text-[11px] text-gray-500">{isFr ? "Accès restreint aux ajouts" : "Restricted add-only access"}</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs text-gray-600 dark:text-gray-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Ajouter de nouveaux projets" : "Add new projects"}</span>
            </li>
            <li className="flex items-center gap-2 text-gray-400">
              <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{isFr ? "Aucune modification possible" : "No edits allowed"}</span>
            </li>
            <li className="flex items-center gap-2 text-gray-400">
              <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{isFr ? "Aucune suppression ni accès aux paramètres" : "No deletions or settings access"}</span>
            </li>
          </ul>
        </div>

        {/* Admin Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#1E293B] border border-blue-100 dark:border-blue-900/40 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                {isFr ? "Rôle : ADMIN" : "Role: ADMIN"}
              </h3>
              <p className="text-[11px] text-gray-500">{isFr ? "Gestion des projets sur le terrain" : "Standard project & directory management"}</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs text-gray-600 dark:text-gray-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Ajouter, modifier et supprimer des projets" : "Add, modify, and delete projects"}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Consulter l'historique d'audit et les diffs" : "Inspect audit log and field diffs"}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Exécuter des retours en arrière (Rollback)" : "Execute project rollbacks"}</span>
            </li>
          </ul>
        </div>

        {/* Super Admin Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#1E293B] border border-amber-200 dark:border-amber-900/60 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                {isFr ? "Rôle : SUPER ADMIN (Suprême)" : "Role: SUPER ADMIN (Supreme)"}
              </h3>
              <p className="text-[11px] text-gray-500">{isFr ? "Contrôle total & gestion exclusive des Paramètres" : "Full control & exclusive Settings authority"}</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs text-gray-600 dark:text-gray-300">
            <li className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{isFr ? "Accès exclusif et déverrouillage de la page Paramètres" : "Exclusive access to unlock Settings page"}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Créer, modifier les PINs et supprimer d'autres administrateurs" : "Create, edit PINs, and delete other administrators"}</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{isFr ? "Changer et attribuer les rôles (Admin ⇄ Super Admin)" : "Switch & elevate roles (Admin ⇄ Super Admin)"}</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Control & Search Bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? "Filtrer les administrateurs..." : "Filter administrators..."}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-[#110195] outline-none text-gray-900 dark:text-white"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            onClick={() => fetchAdmins(true)}
            disabled={isRefreshing}
            className="p-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 disabled:opacity-50 self-end sm:self-auto cursor-pointer"
            title={isFr ? "Actualiser" : "Refresh"}
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Admin Roles List */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#FC9905] animate-spin" />
            <p className="text-sm font-medium text-gray-500">{isFr ? "Chargement des rôles..." : "Loading roles..."}</p>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="py-16 text-center text-gray-500 text-sm">
            {isFr ? "Aucun administrateur trouvé." : "No administrators found."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 text-xs uppercase font-semibold">
                <tr>
                  <th className="px-6 py-4">{isFr ? "Utilisateur" : "User"}</th>
                  <th className="px-6 py-4">{isFr ? "Statut Actuel" : "Current Role"}</th>
                  <th className="px-6 py-4">{isFr ? "Changer le rôle" : "Change Role"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredAdmins.map((admin) => {
                  const isSuperAdmin = admin.role === 'Super Admin' || admin.role === 'Supreme Admin';
                  const isAdmin = admin.role === 'Admin';
                  const isMember = admin.role === 'Member' || admin.role === 'member' || admin.role === 'admin - 1';
                  const isUpdating = updatingId === admin.id;

                  return (
                    <tr key={admin.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                      {/* Name & Avatar */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white shadow-xs ${
                            isSuperAdmin 
                              ? 'bg-gradient-to-br from-amber-500 to-orange-600' 
                              : isAdmin
                                ? 'bg-gradient-to-br from-[#110195] to-blue-700'
                                : 'bg-gradient-to-br from-emerald-500 to-emerald-700'
                          }`}>
                            {admin.nameUser.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-gray-900 dark:text-white block text-sm">
                              {admin.nameUser}
                            </span>
                            <span className="text-[11px] text-gray-400 font-mono">
                              PIN: {admin.pinCode || admin.pin}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Current Role Badge */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {isSuperAdmin ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-xs">
                            <Crown className="w-4 h-4 text-amber-600" />
                            SUPER ADMIN
                          </span>
                        ) : isAdmin ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 shadow-xs">
                            <ShieldCheck className="w-4 h-4 text-blue-600" />
                            ADMIN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 shadow-xs">
                            <Users className="w-4 h-4 text-emerald-600" />
                            MEMBER
                          </span>
                        )}
                      </td>

                      {/* Role Switcher Controls */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="inline-flex rounded-xl p-1 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                          {/* Member button */}
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleRoleChange(admin, 'Member')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                              isMember
                                ? 'bg-white dark:bg-gray-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Member</span>
                          </button>

                          {/* Admin button */}
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleRoleChange(admin, 'Admin')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                              isAdmin
                                ? 'bg-white dark:bg-gray-700 text-blue-700 dark:text-blue-300 shadow-xs'
                                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>Admin</span>
                          </button>

                          {/* Super Admin button */}
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleRoleChange(admin, 'Super Admin')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                              isSuperAdmin
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs'
                                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                            }`}
                          >
                            <Crown className="w-3.5 h-3.5" />
                            <span>Super Admin</span>
                          </button>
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
    </div>
  );
}
