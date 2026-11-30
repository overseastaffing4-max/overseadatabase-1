// src/components/admin/settings/LinksTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Link2,
  Copy,
  ExternalLink,
  Check,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  ToggleLeft,
  ToggleRight,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Users,
  Eye,
  AlertCircle
} from 'lucide-react';
import { UserInformation } from '../../../types/userInformation';
import { userInformationService } from '../../../services/userInformationService';
import { formLinkService } from '../../../services/formLinkService';
import { registerHistoryService } from '../../../services/registerHistoryService';
import { getRoleBadge } from '../../../utils/roleBadge';
import { useLanguage } from '../../../LanguageContext';

interface LinksTabProps {
  adminEmail?: string;
}

export default function LinksTab({ adminEmail = 'admin@overseastaffing.com' }: LinksTabProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [employees, setEmployees] = useState<UserInformation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const data = await userInformationService.getAllUsers();
      setEmployees(data || []);
    } catch (err) {
      console.warn('Erreur chargement employés dans LinksTab:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();

    const onLinksChanged = () => {
      setTick((t) => t + 1);
    };

    window.addEventListener('oss-form-links-changed', onLinksChanged);
    return () => {
      window.removeEventListener('oss-form-links-changed', onLinksChanged);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const handleCopy = (emp: UserInformation) => {
    const fullUrl = formLinkService.generateFullUrl(emp);
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(emp.id);
    showToast(`Lien copié pour ${emp.first_name} ${emp.last_name}`);
    setTimeout(() => {
      setCopiedId((curr) => (curr === emp.id ? null : curr));
    }, 2000);
  };

  const handleToggle = async (emp: UserInformation) => {
    const currentlyActive = formLinkService.isLinkActive(emp.id);
    const newStatus = !currentlyActive;
    
    try {
      await formLinkService.setLinkStatus(emp.id, newStatus);
      setTick((t) => t + 1);

      showToast(
        newStatus
          ? `Lien activé pour ${emp.first_name} ${emp.last_name}`
          : `Lien désactivé pour ${emp.first_name} ${emp.last_name}`
      );

      // Audit log in history
      await registerHistoryService.logAction({
        action_type: newStatus ? 'LINK_ACTIVATED' : 'LINK_DEACTIVATED',
        action_description: `${newStatus ? 'Activation' : 'Désactivation'} du lien de formulaire complet pour ${emp.first_name} ${emp.last_name}`,
        employee_id: emp.id,
        employee_name: `${emp.first_name} ${emp.last_name}`.trim(),
        employee_email: emp.email,
        admin_email: adminEmail,
      });
    } catch (err: any) {
      showToast(`Erreur lors du changement de statut: ${err.message || 'Erreur base de données'}`);
    }
  };

  const handleActivateAll = async () => {
    try {
      const allIds = employees.map((e) => e.id);
      await formLinkService.activateAll(allIds);
      setTick((t) => t + 1);
      showToast('Tous les liens ont été activés avec succès.');

      await registerHistoryService.logAction({
        action_type: 'ALL_LINKS_ACTIVATED',
        action_description: `Activation générale de tous les liens de formulaires (${employees.length} agents)`,
        admin_email: adminEmail,
      });
    } catch (err: any) {
      showToast(`Erreur lors de l'activation générale: ${err.message}`);
    }
  };

  const handleDeactivateAll = async () => {
    try {
      const allIds = employees.map((e) => e.id);
      await formLinkService.deactivateAll(allIds);
      setTick((t) => t + 1);
      showToast('Tous les liens ont été désactivés.');

      await registerHistoryService.logAction({
        action_type: 'ALL_LINKS_DEACTIVATED',
        action_description: `Désactivation générale de tous les liens de formulaires (${employees.length} agents)`,
        admin_email: adminEmail,
      });
    } catch (err: any) {
      showToast(`Erreur lors de la désactivation générale: ${err.message}`);
    }
  };

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const isLinkActive = formLinkService.isLinkActive(emp.id);
      if (statusFilter === 'active' && !isLinkActive) return false;
      if (statusFilter === 'inactive' && isLinkActive) return false;

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      const fullName = `${emp.first_name || ''} ${emp.last_name || ''} ${emp.preferred_name || ''}`.toLowerCase();
      const email = (emp.email || '').toLowerCase();
      const phone = (emp.phone_primary || '').toLowerCase();
      const role = (emp.role || '').toLowerCase();

      return fullName.includes(q) || email.includes(q) || phone.includes(q) || role.includes(q);
    });
  }, [employees, searchQuery, statusFilter]);

  const totalCount = employees.length;
  const activeCount = employees.filter((e) => formLinkService.isLinkActive(e.id)).length;
  const inactiveCount = totalCount - activeCount;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#110195] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-4 duration-200 border border-white/20">
          <CheckCircle2 className="w-4 h-4 text-[#FC9905]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 bg-gradient-to-r from-[#110195]/10 via-[#110195]/5 to-[#FC9905]/10 rounded-3xl border border-[#110195]/15">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#110195] text-white flex items-center justify-center shadow-md shrink-0">
            <Link2 className="w-6 h-6 text-[#FC9905]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-serif font-black text-[#110195] dark:text-white tracking-tight">
                {isFr ? 'Gestion des Liens de Formulaires Complets' : 'Agent Form Links Management'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FC9905]/20 text-[#FC9905]">
                {totalCount} Agents
              </span>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 max-w-2xl leading-relaxed">
              {isFr ? (
                <>Chaque agent dispose d’un lien dédié au format <code className="px-1.5 py-0.5 rounded bg-white dark:bg-gray-800 text-[#110195] dark:text-amber-400 font-mono text-[11px] font-bold border border-gray-200 dark:border-gray-700">/completeform/nom=prenom</code>. Vous pouvez activer ou désactiver chaque lien pour autoriser ou bloquer l’accès.</>
              ) : (
                <>Each agent has a dedicated link in format <code className="px-1.5 py-0.5 rounded bg-white dark:bg-gray-800 text-[#110195] dark:text-amber-400 font-mono text-[11px] font-bold border border-gray-200 dark:border-gray-700">/completeform/name=firstname</code>. You can enable or disable links to grant or restrict access.</>
              )}
            </p>
          </div>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleActivateAll}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            title={isFr ? 'Activer tous les liens' : 'Enable all links'}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isFr ? 'Tout Activer' : 'Enable All'}</span>
          </button>
          <button
            type="button"
            onClick={handleDeactivateAll}
            className="px-3.5 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            title={isFr ? 'Désactiver tous les liens' : 'Disable all links'}
          >
            <XCircle className="w-4 h-4 text-rose-500" />
            <span>{isFr ? 'Tout Désactiver' : 'Disable All'}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1E293B] border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">{isFr ? "Nombre d'agents (Total Liens)" : "Total Agent Links"}</span>
            <Users className="w-4 h-4 text-[#110195]" />
          </div>
          <div className="mt-2 text-2xl font-black text-[#110195] dark:text-white">
            {totalCount}
          </div>
          <span className="text-[11px] text-gray-400 mt-0.5 block">{isFr ? '1 lien dédié par agent' : '1 dedicated link per agent'}</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1E293B] border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600">{isFr ? 'Liens Actifs (Autorisés)' : 'Active Links (Allowed)'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {activeCount}
          </div>
          <span className="text-[11px] text-gray-400 mt-0.5 block">{isFr ? 'Accès ouvert à la modification' : 'Open access for form edits'}</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1E293B] border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500">{isFr ? 'Liens Désactivés (Bloqués)' : 'Disabled Links (Blocked)'}</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
            {inactiveCount}
          </div>
          <span className="text-[11px] text-gray-400 mt-0.5 block">{isFr ? 'Accès bloqué aux formulaires' : 'Blocked form access'}</span>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isFr ? "Rechercher par nom, email..." : "Search by name, email..."}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-900 dark:text-gray-100 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#110195] text-white shadow-xs'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            {isFr ? 'Tous' : 'All'} ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            {isFr ? 'Actifs' : 'Active'} ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('inactive')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'inactive'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            {isFr ? 'Désactivés' : 'Disabled'} ({inactiveCount})
          </button>
        </div>
      </div>

      {/* List of Agents and Links */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-[#110195]" />
          <p className="mt-3 text-xs font-medium">Chargement des liens d'agents...</p>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-3xl p-8">
          <Link2 className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Aucun agent trouvé</h3>
          <p className="text-xs text-gray-400 mt-1">Modifiez vos critères de recherche ou vos filtres.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEmployees.map((emp) => {
            const isLinkActive = formLinkService.isLinkActive(emp.id);
            const canonicalPath = formLinkService.generatePath(emp);
            const fullUrl = formLinkService.generateFullUrl(emp);
            const isCopied = copiedId === emp.id;

            return (
              <div
                key={emp.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 bg-white dark:bg-[#1E293B] ${
                  isLinkActive
                    ? 'border-gray-200/90 dark:border-gray-800 hover:border-blue-200 shadow-2xs'
                    : 'border-rose-200/80 dark:border-rose-950/60 bg-rose-50/20 dark:bg-rose-950/10'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Agent Info */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 shadow-xs ${
                        isLinkActive
                          ? 'bg-[#110195]/10 text-[#110195] dark:bg-blue-900/40 dark:text-blue-200'
                          : 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300'
                      }`}
                    >
                      {emp.first_name?.[0]?.toUpperCase() || 'E'}
                      {emp.last_name?.[0]?.toUpperCase() || 'M'}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-gray-900 dark:text-white truncate">
                          {emp.first_name} {emp.last_name}
                        </span>
                        {emp.preferred_name && (
                          <span className="text-xs text-gray-500 font-normal">
                            ({emp.preferred_name})
                          </span>
                        )}
                        {getRoleBadge(emp.role)}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                            isLinkActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                          }`}
                        >
                          {isLinkActive ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Lien Actif
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-rose-600" />
                              Lien Bloqué
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
                        {emp.email && <span>{emp.email}</span>}
                        {emp.phone_primary && (
                          <span>• {emp.phone_primary}</span>
                        )}
                        <span>• ID: <strong className="font-mono text-gray-700 dark:text-gray-300">{emp.id.slice(0, 8)}</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Middle: Full Link display */}
                  <div className="flex-1 lg:max-w-lg min-w-0">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200/80 dark:border-gray-700">
                      <Link2 className="w-3.5 h-3.5 text-[#FC9905] shrink-0" />
                      <span className="font-mono text-xs text-gray-700 dark:text-gray-200 truncate select-all">
                        {fullUrl}
                      </span>
                    </div>
                  </div>

                  {/* Right: Actions & Toggle */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(emp)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isCopied
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                      }`}
                      title="Copier le lien complet de production"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-[#FC9905]" />}
                      <span>{isCopied ? 'Copié !' : 'Copier'}</span>
                    </button>

                    <a
                      href={canonicalPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white hover:bg-amber-50 hover:border-[#FC9905] dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Tester et ouvrir le formulaire"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#FC9905]" />
                      <span>Tester</span>
                    </a>

                    {/* Active/Inactive Toggle Switch */}
                    <button
                      type="button"
                      onClick={() => handleToggle(emp)}
                      className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        isLinkActive ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'
                      }`}
                      role="switch"
                      aria-checked={isLinkActive}
                      title={isLinkActive ? 'Désactiver le lien' : 'Activer le lien'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
                          isLinkActive ? 'translate-x-8' : 'translate-x-0'
                        }`}
                      >
                        {isLinkActive ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
