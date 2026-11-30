// src/components/admin/HistoryTab.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { auditService } from '../../services/auditService';
import { AuditLog, AuditFilters, ActionLabelOption } from '../../types/audit';
import { 
  Search, 
  RotateCw, 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  FilterX, 
  ShieldCheck, 
  LogIn, 
  LogOut, 
  UserPlus, 
  UserCheck, 
  UserX, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  KeyRound, 
  Info, 
  Globe, 
  Clock, 
  X,
  FileText,
  Layers,
  ChevronDown
} from 'lucide-react';

const PAGE_SIZE = 20;

function formatValue(val: any): string {
  if (val === null || val === undefined || val === '') return 'Non spécifié';
  if (typeof val === 'boolean') return val ? 'Oui' : 'Non';
  if (Array.isArray(val)) return val.length > 0 ? val.join(', ') : 'Aucun';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function AuditFormattedDetails({ details }: { details: Record<string, any> }) {
  if (!details || Object.keys(details).length === 0) {
    return <span className="text-gray-400 italic">Aucun détail</span>;
  }

  const changes = details.changes;
  const showMetadata = Object.entries(details).some(([key, val]) => !['changes', 'modified_fields'].includes(key) && val !== null && val !== undefined && val !== '');

  return (
    <div className="space-y-4">
      {changes && Object.keys(changes).length > 0 && (
        <div className="space-y-2.5">
          <div className="font-bold text-sm text-gray-900 dark:text-white pb-1 border-b border-gray-100 dark:border-gray-800">
            Champs modifiés
          </div>
          {Object.entries(changes).map(([key, val]: [string, any]) => {
            const isDiff = val && typeof val === 'object' && ('old' in val || 'new' in val);
            const oldVal = isDiff ? val.old : null;
            const newVal = isDiff ? val.new : val;

            return (
              <div key={key} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/60 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-gray-800 dark:text-gray-200 capitalize">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded">
                    Modifié
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {isDiff && oldVal !== undefined && (
                    <>
                      <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 line-through border border-rose-200 dark:border-rose-800/40">
                        {formatValue(oldVal)}
                      </span>
                      <span className="text-gray-400 font-bold text-sm">➔</span>
                    </>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800/40">
                    {formatValue(newVal)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showMetadata && (
        <div className="space-y-2.5 mt-4">
          <div className="font-bold text-sm text-gray-900 dark:text-white pb-1 border-b border-gray-100 dark:border-gray-800">
            Métadonnées
          </div>
          <div className="space-y-1">
            {Object.entries(details).map(([key, val]) => {
              if (['changes', 'modified_fields'].includes(key)) return null;
              if (val === undefined || val === null || val === '') return null;

              return (
                <div key={key} className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-2 pl-1 bg-gray-50 dark:bg-gray-800/40 p-2 rounded-lg">
                  <span className="text-[#FC9905] font-bold shrink-0">•</span>
                  <span className="font-semibold capitalize">{key.replace(/_/g, ' ')} :</span>
                  <span className="font-medium break-all">{formatValue(val)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function HistoryTab() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);

  // Filters
  const [filters, setFilters] = useState<AuditFilters>({
    action: 'all',
    adminEmail: '',
    startDate: '',
    endDate: '',
    searchQuery: '',
  });

  // Modal detail for inspect
  const [inspectLog, setInspectLog] = useState<AuditLog | null>(null);

  const actionLabels = useMemo(() => auditService.getActionLabels(), []);

  const loadLogs = useCallback(async (isRef = false) => {
    if (isRef) setRefreshing(true);
    else setLoading(true);

    try {
      const result = await auditService.getLogs(page, PAGE_SIZE, filters);
      setLogs(result.logs);
      setTotalLogs(result.total);
    } catch (err) {
      console.warn('Erreur chargement logs audit:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, filters]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const totalPages = Math.ceil(totalLogs / PAGE_SIZE) || 1;

  const handleResetFilters = () => {
    setFilters({
      action: 'all',
      adminEmail: '',
      startDate: '',
      endDate: '',
      searchQuery: '',
    });
    setPage(0);
  };

  const getActionBadge = (action: string) => {
    const meta = actionLabels.find(a => a.value === action);
    const label = meta ? meta.label : action;

    switch (action) {
      case 'login':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <LogIn className="w-3.5 h-3.5 text-[#FC9905]" />
            <span>{label}</span>
          </span>
        );
      case 'logout':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <LogOut className="w-3.5 h-3.5 text-slate-500" />
            <span>{label}</span>
          </span>
        );
      case 'create_agent':
      case 'create_admin':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <UserPlus className="w-3.5 h-3.5 text-emerald-500" />
            <span>{label}</span>
          </span>
        );
      case 'update_agent':
      case 'update_admin_password':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Edit3 className="w-3.5 h-3.5 text-[#110195] dark:text-blue-400" />
            <span>{label}</span>
          </span>
        );
      case 'toggle_agent_status':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
            <span>{label}</span>
          </span>
        );
      case 'approve_correction':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />
            <span>{label}</span>
          </span>
        );
      case 'reject_correction':
      case 'delete_agent':
      case 'delete_admin':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <XCircle className="w-3.5 h-3.5 text-rose-500" />
            <span>{label}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
            <Info className="w-3.5 h-3.5 text-gray-500" />
            <span>{label}</span>
          </span>
        );
    }
  };

  /**
   * Formate les détails en phrase claire en français selon les consignes
   */
  const renderDetailsSummary = (log: AuditLog) => {
    const details = log.details || {};

    switch (log.action) {
      case 'login':
        return <span className="font-medium text-gray-800 dark:text-gray-200">Connexion au panneau admin</span>;

      case 'logout':
        return <span className="font-medium text-gray-800 dark:text-gray-200">Déconnexion du panneau admin</span>;

      case 'create_agent': {
        const nom = details.agent_nom || '';
        const prenom = details.agent_prenom || '';
        const email = details.agent_email || '';
        const role = details.agent_role ? ` (Rôle: ${details.agent_role})` : '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Création de l'agent <strong className="font-semibold text-gray-900 dark:text-white">{nom} {prenom}</strong> {email && <span className="text-gray-500">({email})</span>}
            {role && <span className="text-xs text-gray-500 ml-1">{role}</span>}
          </div>
        );
      }

      case 'update_agent': {
        const nom = details.agent_nom || '';
        const prenom = details.agent_prenom || '';
        const fields = details.modified_fields;
        const fieldStr = Array.isArray(fields) && fields.length > 0 ? fields.join(', ') : 'profil';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Modification de l'agent <strong className="font-semibold text-gray-900 dark:text-white">{nom} {prenom}</strong>
            <span className="text-xs text-gray-500 block mt-0.5 font-mono">
              Champs modifiés : {fieldStr}
            </span>
          </div>
        );
      }

      case 'toggle_agent_status': {
        const nom = details.agent_nom || '';
        const prenom = details.agent_prenom || '';
        const statut = details.new_status || (details.actif ? 'actif' : 'inactif');
        const isActif = statut === 'actif';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Agent <strong className="font-semibold text-gray-900 dark:text-white">{nom} {prenom}</strong> — Statut :{' '}
            <span className={`font-bold uppercase text-xs ${isActif ? 'text-emerald-600' : 'text-rose-500'}`}>
              {statut}
            </span>
          </div>
        );
      }

      case 'delete_agent': {
        const nom = details.agent_nom || '';
        const prenom = details.agent_prenom || '';
        const email = details.agent_email || '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Suppression de l'agent <strong className="font-semibold text-rose-600 dark:text-rose-400">{nom} {prenom}</strong> {email && <span className="text-gray-500">({email})</span>}
          </div>
        );
      }

      case 'approve_correction': {
        const id = details.correction_id || '';
        const date = details.date ? ` pour le ${details.date}` : '';
        const agent = details.agent_prenom ? ` (${details.agent_prenom} ${details.agent_nom || ''})` : '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Approbation de la correction <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">n°{id}</span>{date}{agent}
          </div>
        );
      }

      case 'reject_correction': {
        const id = details.correction_id || '';
        const date = details.date ? ` pour le ${details.date}` : '';
        const motif = details.motif || details.commentaire || 'Non spécifié';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Rejet de la correction <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">n°{id}</span>{date}
            <span className="text-xs text-rose-600 dark:text-rose-400 block mt-0.5">
              Motif : {motif}
            </span>
          </div>
        );
      }

      case 'create_admin': {
        const newEmail = details.new_admin_email || details.email || '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Création de l'administrateur <strong className="font-semibold text-purple-700 dark:text-purple-300">{newEmail}</strong>
          </div>
        );
      }

      case 'update_admin_password': {
        const targetEmail = details.target_admin_email || '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Modification du mot de passe de l'administrateur <strong className="font-semibold text-blue-700 dark:text-blue-300">{targetEmail}</strong>
          </div>
        );
      }

      case 'delete_admin': {
        const targetEmail = details.target_admin_email || '';
        return (
          <div className="text-gray-800 dark:text-gray-200">
            Suppression de l'administrateur <strong className="font-semibold text-rose-600 dark:text-rose-400">{targetEmail}</strong>
          </div>
        );
      }

      default:
        return (
          <span className="text-gray-700 dark:text-gray-300 font-mono text-xs truncate max-w-xs block">
            {details.message || JSON.stringify(details)}
          </span>
        );
    }
  };

  const hasActiveFilters = 
    filters.action !== 'all' || 
    Boolean(filters.adminEmail) || 
    Boolean(filters.startDate) || 
    Boolean(filters.endDate) || 
    Boolean(filters.searchQuery);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#110195] via-[#1D08A8] to-[#2A17B8] text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#FC9905]/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-1/4 w-64 h-64 bg-blue-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-white/90">
              <span className="text-base"></span>
              <span>Journal d'audit & Traçabilité</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Historique des Actions Administrateurs
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
              Consultez l'historique complet, infalsifiable et sécurisé de toutes les connexions, créations d'agents, approbations de corrections et modifications du système.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => loadLogs(true)}
              disabled={refreshing || loading}
              className="p-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-white transition-all hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-2 text-xs font-bold"
              title="Actualiser les logs"
            >
              <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>
        </div>

        {/* Quick Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Total d'actions tracées</span>
            <span className="text-xl sm:text-2xl font-black">{totalLogs}</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Format d'audit</span>
            <span className="text-xs sm:text-sm font-bold text-emerald-300 mt-1 block">
              JSONB + Horodatage local
            </span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Intégrité des logs</span>
            <span className="text-xs sm:text-sm font-bold text-[#FC9905] mt-1 flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Lecture seule (Append)
            </span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-[11px] text-white/70 font-medium block">Page active</span>
            <span className="text-xs sm:text-sm font-bold text-white mt-1 block">
              Page {page + 1} / {totalPages}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1E293B] p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* General Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={filters.searchQuery || ''}
              onChange={(e) => {
                setFilters(prev => ({ ...prev, searchQuery: e.target.value }));
                setPage(0);
              }}
              placeholder="Rechercher par email, mot-clé, détail ou IP..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#110195] focus:border-transparent transition-all"
            />
          </div>

          {/* Action Filter Dropdown */}
          <div className="w-full sm:w-64">
            <select
              value={filters.action}
              onChange={(e) => {
                setFilters(prev => ({ ...prev, action: e.target.value }));
                setPage(0);
              }}
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#110195] transition-all cursor-pointer"
            >
              {actionLabels.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Admin Email specific filter */}
          <div className="w-full sm:w-56">
            <input
              type="text"
              value={filters.adminEmail}
              onChange={(e) => {
                setFilters(prev => ({ ...prev, adminEmail: e.target.value }));
                setPage(0);
              }}
              placeholder="Filtrer par email admin..."
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#110195] transition-all"
            />
          </div>
        </div>

        {/* Second row: Dates & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <span className="text-gray-500 font-medium">Du:</span>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => {
                  setFilters(prev => ({ ...prev, startDate: e.target.value }));
                  setPage(0);
                }}
                className="px-2.5 py-1.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-700 dark:text-gray-300 outline-none focus:ring-1 focus:ring-[#110195]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-gray-500 font-medium">Au:</span>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => {
                  setFilters(prev => ({ ...prev, endDate: e.target.value }));
                  setPage(0);
                }}
                className="px-2.5 py-1.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-700 dark:text-gray-300 outline-none focus:ring-1 focus:ring-[#110195]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
            <span className="text-gray-500 font-medium">
              {totalLogs} entrée{totalLogs > 1 ? 's' : ''} trouvée{totalLogs > 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-sm border border-gray-200/80 dark:border-gray-800 overflow-hidden">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-gray-400">
            <RotateCw className="w-8 h-8 animate-spin text-[#FC9905]" />
            <p className="text-xs font-medium">Chargement du journal d'audit...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-center p-6 text-gray-500 dark:text-gray-400">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3">
              <Layers className="w-7 h-7 text-gray-400" />
            </div>
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              Aucun log d'audit trouvé
            </p>
            <p className="text-xs text-gray-400 mt-1 max-w-sm">
              {hasActiveFilters
                ? 'Aucune action ne correspond à vos filtres actuels. Essayez de réinitialiser vos critères de recherche.'
                : "Les actions administratives apparaîtront ici automatiquement dès qu'une opération sera réalisée."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-xs font-bold rounded-xl"
              >
                Effacer les filtres
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-50/80 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider text-[11px] border-b border-gray-200/80 dark:border-gray-800">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Date / Heure</th>
                  <th className="py-3.5 px-4 sm:px-6">Administrateur</th>
                  <th className="py-3.5 px-4 sm:px-6">Action</th>
                  <th className="py-3.5 px-4 sm:px-6">Détails</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">IP / Réseau</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80 font-normal">
                {logs.map((log) => {
                  const dateObj = new Date(log.created_at);
                  const formattedDate = dateObj.toLocaleDateString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  });
                  const formattedTime = dateObj.toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-blue-50/40 dark:hover:bg-gray-800/40 transition-colors group cursor-pointer"
                      onClick={() => setInspectLog(log)}
                    >
                      {/* Date / Time */}
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <div>
                            <span className="font-semibold text-gray-900 dark:text-white block">
                              {formattedDate}
                            </span>
                            <span className="text-[11px] text-gray-500 font-mono">
                              {formattedTime}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Administrator */}
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {log.admin_email}
                        </div>
                      </td>

                      {/* Action Badge */}
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        {getActionBadge(log.action)}
                      </td>

                      {/* Formatted Details */}
                      <td className="py-3.5 px-4 sm:px-6 max-w-md">
                        {renderDetailsSummary(log)}
                      </td>

                      {/* IP / User Agent */}
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-gray-500 bg-gray-100 dark:bg-gray-800/70 px-2 py-0.5 rounded-md">
                          <Globe className="w-3 h-3 text-gray-400" />
                          <span>{log.ip_address || '127.0.0.1'}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4 bg-gray-50/50 dark:bg-gray-900/30">
          <div className="text-xs text-gray-500 font-medium">
            Affichage de {logs.length} sur {totalLogs} événement{totalLogs > 1 ? 's' : ''}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0 || loading}
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Précédent</span>
            </button>

            <span className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300 font-mono">
              Page {page + 1} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={page + 1 >= totalPages || loading}
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-all cursor-pointer"
            >
              <span>Suivant</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Inspect Log Details Modal */}
      <AnimatePresence>
        {inspectLog && (
          <div
            className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setInspectLog(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-lg border border-gray-100 dark:border-gray-800 overflow-hidden text-left"
            >
              {/* Header */}
              <div className="p-5 bg-gradient-to-r from-[#110195] to-[#2A17B8] text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#FC9905]">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">Détails de l'événement d'audit</h3>
                    <p className="text-[11px] text-white/80 font-mono">
                      ID: {inspectLog.id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectLog(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-900/60 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-800">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Date & Heure</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {new Date(inspectLog.created_at).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Administrateur</span>
                    <span className="font-semibold text-gray-900 dark:text-white truncate block">
                      {inspectLog.admin_email}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Action</span>
                    <div className="mt-1">{getActionBadge(inspectLog.action)}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Adresse IP</span>
                    <span className="font-mono text-gray-700 dark:text-gray-300">
                      {inspectLog.ip_address || 'Non spécifiée'}
                    </span>
                  </div>
                </div>

                {inspectLog.user_agent && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Navigateur / User Agent</span>
                    <div className="p-2.5 bg-gray-50 dark:bg-gray-900/60 rounded-xl font-mono text-[11px] text-gray-600 dark:text-gray-300 break-all border border-gray-100 dark:border-gray-800">
                      {inspectLog.user_agent}
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1.5">Détails de l'opération</span>
                  <div className="bg-white dark:bg-[#1E293B] rounded-xl max-h-[400px] overflow-y-auto">
                    <AuditFormattedDetails details={inspectLog.details || {}} />
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectLog(null)}
                  className="px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-800 dark:text-gray-200 rounded-xl font-semibold text-xs transition-colors"
                >
                  Fermer
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default HistoryTab;
