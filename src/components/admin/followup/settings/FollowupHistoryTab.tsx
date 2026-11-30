// src/components/admin/followup/settings/FollowupHistoryTab.tsx
import React, { useState, useEffect } from 'react';
import {
  History, Search, Calendar, Filter, RefreshCw,
  ChevronLeft, ChevronRight, UserRound, Shield, Info, Clock, Building2, Mail,
} from 'lucide-react';
import { FollowupHistoryItem } from '../../../../types/followupSettings';
import { followupHistoryService } from '../../../../services/followupHistoryService';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';
import { formatTimestampLocal } from '../../../../utils/dateUtils';

export function FollowupHistoryTab() {
  const { t } = useFollowupLanguage();
  useLanguageSync();

  const [logs, setLogs] = useState<FollowupHistoryItem[]>([]);
  const [totalLogs, setTotalLogs] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [actionType, setActionType] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const result = await followupHistoryService.getLogs({
        searchQuery,
        actionType,
        dateFilter,
        page: currentPage,
        pageSize,
      });
      setLogs(result.logs);
      setTotalLogs(result.total);
    } catch (e) {
      console.warn('Erreur chargement followup history:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [searchQuery, actionType, dateFilter, currentPage]);

  const totalPages = Math.ceil(totalLogs / pageSize) || 1;

  const formatTimestamp = (ts: string) => {
    return formatTimestampLocal(ts);
  };

  const getActionBadge = (type: string) => {
    switch (type) {
      case 'followup_pin_change':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">🔑 PIN Change</span>;
      case 'followup_create':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">➕ Creation</span>;
      case 'followup_update':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">✏️ Update</span>;
      case 'followup_delete':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">🗑️ Deletion</span>;
      case 'followup_message':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20">💬 Message</span>;
      case 'followup_assessment':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">📝 Assessment</span>;
      case 'followup_interview':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/20">🎤 Interview</span>;
      case 'followup_email':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">📧 Email</span>;
      case 'followup_mark_done':
        return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-500/20">✅ Done</span>;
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
            <span>{t('Historique Global des Follow-ups', 'Global Follow-up Audit Logs')}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t(`Journal d'audit complet des actions sur les suivis, messages, assessments, interviews et emails (${totalLogs} entrées)`, `Complete audit trail of actions on follow-ups, messages, assessments, interviews, and emails (${totalLogs} entry/entries)`)}
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={t('Rechercher organisation, nom, admin...', 'Search organization, name, admin...')}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white"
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
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] cursor-pointer text-gray-800 dark:text-gray-200"
          >
            <option value="all">{t('Toutes les actions', 'All Actions')}</option>
            <option value="followup_pin_change">{t('Changement Code PIN', 'PIN Change')}</option>
            <option value="followup_create">{t('Création Follow-up', 'Follow-up Creation')}</option>
            <option value="followup_update">{t('Mise à jour Follow-up', 'Follow-up Update')}</option>
            <option value="followup_delete">{t('Suppression Follow-up', 'Follow-up Deletion')}</option>
            <option value="followup_message">{t('Message Ajouté', 'Message Added')}</option>
            <option value="followup_assessment">{t('Assessment Ajouté', 'Assessment Added')}</option>
            <option value="followup_interview">{t('Interview Ajoutée', 'Interview Added')}</option>
            <option value="followup_email">{t('Email Ajouté', 'Email Added')}</option>
            <option value="followup_mark_done">{t('Marqué Terminé', 'Marked Done')}</option>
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
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E293B] rounded-xl border border-gray-200 dark:border-gray-700 text-xs outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white"
          />
        </div>

        {/* Reset Filters */}
        <button
          onClick={() => {
            setSearchQuery('');
            setActionType('all');
            setDateFilter('');
            setCurrentPage(1);
          }}
          className="py-2 px-3 bg-gray-200/80 hover:bg-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          {t('Réinitialiser les filtres', 'Reset Filters')}
        </button>
      </div>

      {/* History Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-4">{t('Date & Heure', 'Date & Time')}</th>
                <th className="py-3.5 px-4">{t('Action', 'Action')}</th>
                <th className="py-3.5 px-4">{t('Follow-up', 'Follow-up')}</th>
                <th className="py-3.5 px-4">{t('Description', 'Description')}</th>
                <th className="py-3.5 px-4">{t('Admin', 'Admin')}</th>
                <th className="py-3.5 px-4">{t('Adresse IP', 'IP Address')}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#FC9905] mb-2" />
                    <span>{t('Chargement de l\'historique...', 'Loading audit history...')}</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <Info className="w-6 h-6 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                    <span>{t('Aucun enregistrement trouvé correspondant aux filtres.', 'No logs found matching selected filters.')}</span>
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
                      {log.organization_name || log.user_name || log.person_name ? (
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#FC9905]" />
                            {log.organization_name || 'N/A'}
                          </div>
                          {(log.user_name || log.person_name) && (
                            <div className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                              <UserRound className="w-3 h-3 text-gray-400" />
                              <span>{log.user_name || log.person_name}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400 font-normal">{t('Système / N/A', 'System / N/A')}</span>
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
              Page <span className="font-bold text-gray-900 dark:text-white">{currentPage}</span> {t('sur', 'of')} <span className="font-bold">{totalPages}</span>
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

export default FollowupHistoryTab;
