// src/components/admin/settings/HistoryTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { History, Search, Calendar, Filter, RefreshCw, ChevronLeft, ChevronRight, User, Shield, Info, Clock } from 'lucide-react';
import { RegisterHistoryItem } from '../../../types/registerSettings';
import { registerHistoryService } from '../../../services/registerHistoryService';
import { useLanguage } from '../../../LanguageContext';

export default function HistoryTab() {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [logs, setLogs] = useState<RegisterHistoryItem[]>([]);
  const [totalLogs, setTotalLogs] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [actionType, setActionType] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [adminFilter, setAdminFilter] = useState('all'); // ✅ "Tous" par défaut
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const result = await registerHistoryService.getLogs({
        searchQuery,
        actionType,
        dateFilter,
        adminFilter,
        page: currentPage,
        pageSize,
      });
      setLogs(result.logs);
      setTotalLogs(result.total);
    } catch (e) {
      console.warn('Erreur chargement history:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [searchQuery, actionType, dateFilter, adminFilter, currentPage]);

  // ✅ Liste UNIQUE de tous les admins pour le filtre
  const uniqueAdmins = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(log => {
      if (log.admin_email && log.admin_email.trim()) {
        set.add(log.admin_email.trim());
      }
    });
    return Array.from(set).sort();
  }, [logs]);

  const totalPages = Math.ceil(totalLogs / pageSize) || 1;

  const formatTimestamp = (ts: string) => {
    if (!ts) return '-';
    try {
      const d = new Date(ts);
      return d.toLocaleString('fr-FR', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return ts;
    }
  };

  const getActionBadge = (type: string) => {
    switch (type) {
      case 'update_pin':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">🔑 Modif PIN</span>;
      case 'register_employee':
      case 'create_employee':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">➕ Création</span>;
      case 'update_employee':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">✏️ Modification</span>;
      case 'delete_employee':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">🗑️ Suppression</span>;
      default:
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-gray-500/10 text-gray-700 dark:text-gray-300 border border-gray-500/20">{type}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <History className="w-6 h-6 text-[#FC9905]" />
            <span>{isFr ? 'Historique Global des Enregistrements' : 'Global Audit Logs'}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {isFr
              ? `Journal complet de TOUTES les actions réalisées par TOUS les administrateurs (${totalLogs} entrée${totalLogs > 1 ? 's' : ''})`
              : `Complete audit trail of ALL actions by ALL administrators (${totalLogs} entry/entries)`}
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          <span>{isFr ? 'Actualiser' : 'Refresh'}</span>
        </button>
      </div>

      {/* ✅ Info Banner */}
      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {isFr
            ? "Cette page affiche l'historique de TOUS les administrateurs. Utilisez le filtre ci-dessous pour voir uniquement les actions d'un administrateur spécifique."
            : "This page shows the history of ALL administrators. Use the filter below to see only one administrator's actions."}
        </span>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800">
        {/* Search Input */}
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={isFr ? "Rechercher nom, email, admin..." : "Search name, email, admin..."}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>

        {/* Action Type Filter */}
        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">{isFr ? 'Toutes les actions' : 'All Actions'}</option>
            <option value="update_pin">{isFr ? 'Code PIN (update_pin)' : 'PIN Code'}</option>
            <option value="register_employee">{isFr ? "Création d'employé" : 'Employee Creation'}</option>
            <option value="update_employee">{isFr ? "Modification d'employé" : 'Employee Update'}</option>
            <option value="delete_employee">{isFr ? "Suppression d'employé" : 'Employee Deletion'}</option>
          </select>
        </div>

        {/* ✅ Admin Filter — All Admins by default */}
        <div className="relative">
          <User className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <select
            value={adminFilter}
            onChange={(e) => {
              setAdminFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer"
          >
            <option value="all">{isFr ? 'Tous les admins' : 'All Admins'}</option>
            {uniqueAdmins.map((email) => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        </div>

        {/* Date Filter */}
        <div className="relative">
          <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
          />
        </div>
      </div>

      {/* Reset Filters */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            setSearchQuery('');
            setActionType('all');
            setDateFilter('');
            setAdminFilter('all');
            setCurrentPage(1);
          }}
          className="py-2 px-3 bg-gray-200/80 hover:bg-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          {isFr ? 'Réinitialiser filtres' : 'Reset Filters'}
        </button>
      </div>

      {/* History Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-4">{isFr ? 'Date & Heure' : 'Date & Time'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Action' : 'Action'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Employé' : 'Employee'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Description' : 'Description'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Admin' : 'Admin'}</th>
                <th className="py-3.5 px-4">{isFr ? 'Adresse IP' : 'IP Address'}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#FC9905] mb-2" />
                    <span>{isFr ? "Chargement de l'historique..." : 'Loading audit history...'}</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <Info className="w-6 h-6 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                    <span>{isFr ? "Aucun enregistrement trouvé d'après les filtres sélectionnés." : 'No logs found matching selected filters.'}</span>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-gray-600 dark:text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        <span>{formatTimestamp(log.created_at)}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getActionBadge(log.action_type)}
                    </td>

                    <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-white">
                      {log.employee_name ? (
                        <div>
                          <div className="font-semibold">{log.employee_name}</div>
                          {log.employee_email && (
                            <div className="text-[11px] text-gray-400">{log.employee_email}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400 font-normal">System / N/A</span>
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

                    <td className="py-3.5 px-4 font-mono text-gray-500 dark:text-gray-400 text-[11px]">
                      {log.ip_address || '127.0.0.1'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-gray-900/50 text-xs">
            <span className="text-gray-500">
              Page <span className="font-bold text-gray-900 dark:text-white">{currentPage}</span> sur <span className="font-bold">{totalPages}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || loading}
                className="p-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || loading}
                className="p-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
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
