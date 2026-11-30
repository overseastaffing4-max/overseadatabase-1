// src/components/admin/email/settings/EmailHistoryTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  History, Search, Filter, RefreshCw, ChevronLeft, ChevronRight, Info, Clock,
  Mail, Building2, UserRound, Shield,
} from 'lucide-react';
import { emailHistoryService, EmailHistoryItem } from '../../../../services/emailHistoryService';
import { formatTimestampLocal } from '../../../../utils/dateUtils';

export default function EmailHistoryTab() {
  const [logs, setLogs] = useState<EmailHistoryItem[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [actionType, setActionType] = useState('all');
  const [adminFilter, setAdminFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const result = await emailHistoryService.getLogs({
        searchQuery, actionType, adminFilter, dateFilter,
        page: currentPage, pageSize,
      });
      setLogs(result.logs);
      setTotalLogs(result.total);
    } catch (e) {
      console.warn('Erreur chargement email history:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, [searchQuery, actionType, adminFilter, dateFilter, currentPage]);

  const uniqueAdmins = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => { if (l.admin_email) set.add(l.admin_email); });
    return Array.from(set).sort();
  }, [logs]);

  const totalPages = Math.ceil(totalLogs / pageSize) || 1;

  const getActionBadge = (type: string) => {
    switch (type) {
      case 'email_create':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 flex items-center gap-1"><Mail className="w-3 h-3" /> Création</span>;
      case 'email_update':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-700 border border-blue-500/20 flex items-center gap-1"><Mail className="w-3 h-3" /> Modification</span>;
      case 'email_delete':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/10 text-rose-700 border border-rose-500/20 flex items-center gap-1"><Mail className="w-3 h-3" /> Suppression</span>;
      case 'update_email_pin':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-700 border border-amber-500/20">🔑 PIN</span>;
      default:
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-gray-500/10 text-gray-700 border border-gray-500/20">{type}</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <History className="w-6 h-6 text-[#FC9905]" />
            <span>Historique Global des Emails</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Journal complet de TOUTES les actions effectuées par TOUS les administrateurs ({totalLogs} entrées)
          </p>
        </div>
        <button
          onClick={fetchLogs}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          Actualiser
        </button>
      </div>

      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>Cette page affiche l'historique de TOUS les administrateurs. Utilisez le filtre pour affiner.</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Rechercher organisation, email, admin..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={actionType}
            onChange={(e) => { setActionType(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">Toutes les actions</option>
            <option value="email_create">Création</option>
            <option value="email_update">Modification</option>
            <option value="email_delete">Suppression</option>
            <option value="update_email_pin">Code PIN</option>
          </select>
        </div>

        <div className="relative">
          <UserRound className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={adminFilter}
            onChange={(e) => { setAdminFilter(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">Tous les admins</option>
            {uniqueAdmins.map(email => (
              <option key={email} value={email}>{email}</option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Clock className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => { setSearchQuery(''); setActionType('all'); setAdminFilter('all'); setDateFilter(''); setCurrentPage(1); }}
          className="px-3 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Réinitialiser les filtres
        </button>
      </div>

      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-4">Date & Heure</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Email / Contact</th>
                <th className="py-3.5 px-4">Description</th>
                <th className="py-3.5 px-4">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#FC9905] mb-2" />
                    <span>Chargement...</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <Info className="w-6 h-6 mx-auto mb-2 text-gray-300" />
                    <span>Aucun enregistrement.</span>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-gray-600 dark:text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        <span>{formatTimestampLocal(log.created_at)}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{getActionBadge(log.action_type)}</td>
                    <td className="py-3.5 px-4 font-medium">
                      {log.organisation || log.contact_name ? (
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#FC9905]" />
                            {log.organisation || 'N/A'}
                          </div>
                          {log.contact_name && (
                            <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                              <UserRound className="w-3 h-3" /> {log.contact_name}
                            </div>
                          )}
                          {log.email_address && (
                            <div className="text-[11px] text-blue-600 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3" /> {log.email_address}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300 max-w-xs truncate" title={log.action_description || ''}>
                      {log.action_description || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#110195] dark:text-[#FC9905]">
                      <div className="flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" />
                        <span>{log.admin_email || 'Admin'}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-gray-900/50 text-xs">
            <span className="text-gray-500">Page <strong>{currentPage}</strong> sur <strong>{totalPages}</strong></span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || loading}
                className="p-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || loading}
                className="p-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
