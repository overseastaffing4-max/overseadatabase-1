// src/components/admin/CorrectionsTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CorrectionRequest } from '../../types/admin';
import { pointageService } from '../../services/pointageService';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { 
  FileCheck2, CheckCircle2, XCircle, Clock, Calendar, 
  User, MessageSquare, AlertCircle, RotateCw, Check, X, 
  Loader2, FilterX, Search, Sparkles, Send, ShieldCheck, ArrowRight,
  LayoutGrid, List
} from 'lucide-react';

function formatTimeDisplay(val?: string | null): string {
  if (!val) return '—';
  const clean = val.trim();
  const match = clean.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  try {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    }
  } catch {
    // fallback
  }
  return clean || '—';
}

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}

export default function CorrectionsTab() {
  const [corrections, setCorrections] = useState<CorrectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'EN_ATTENTE' | 'ALL' | 'APPROUVEE' | 'REJETEE'>('EN_ATTENTE');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Processing action state
  const [processingId, setProcessingId] = useState<string | number | null>(null);

  // Reject Modal State
  const [rejectingCorrection, setRejectingCorrection] = useState<CorrectionRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Toast state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCorrections = async (isRef = false) => {
    if (isRef) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await pointageService.getAllCorrections();
      setCorrections(data);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.LOAD_CORRECTIONS), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCorrections();
  }, []);

  // Filtered corrections
  const filteredCorrections = useMemo(() => {
    return corrections.filter(c => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        (c.agent_nom || '').toLowerCase().includes(q) ||
        (c.agent_prenom || '').toLowerCase().includes(q) ||
        (c.agent_email || '').toLowerCase().includes(q) ||
        (c.date || '').includes(q) ||
        (c.motif || '').toLowerCase().includes(q);

      const matchesStatus = 
        statusFilter === 'ALL' || c.statut === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [corrections, searchQuery, statusFilter]);

  // Quick stats
  const pendingCount = corrections.filter(c => c.statut === 'EN_ATTENTE').length;
  const approvedCount = corrections.filter(c => c.statut === 'APPROUVEE').length;
  const rejectedCount = corrections.filter(c => c.statut === 'REJETEE').length;

  // Approve action
  const handleApprove = async (correction: CorrectionRequest) => {
    setProcessingId(correction.id);
    try {
      await pointageService.approveCorrection(correction.id, 'Correction approuvée par l\'administrateur');
      showToast(`Correction pour ${correction.agent_prenom} ${correction.agent_nom} approuvée avec succès !`);
      fetchCorrections(true);
    } catch (err: any) {
      showToast(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.CORRECTION_APPROVE_ERROR), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  // Reject action
  const handleOpenReject = (correction: CorrectionRequest) => {
    setRejectingCorrection(correction);
    setRejectReason('');
    setRejectError(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectingCorrection) return;

    if (!rejectReason.trim()) {
      setRejectError(MESSAGES.ERROR.REJECTION_REASON_REQUIRED);
      return;
    }

    setProcessingId(rejectingCorrection.id);
    try {
      await pointageService.rejectCorrection(rejectingCorrection.id, rejectReason.trim());
      showToast(`La demande de ${rejectingCorrection.agent_prenom} a été refusée.`);
      setRejectingCorrection(null);
      fetchCorrections(true);
    } catch (err: any) {
      setRejectError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.CORRECTION_REJECT_ERROR));
    } finally {
      setProcessingId(null);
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
            className={`fixed top-6 right-6 z-[120] px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-3 text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800'
                : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            <FileCheck2 className="w-7 h-7 text-[#110195] dark:text-[#FC9905]" />
            <span>Approbation des Demandes de Correction</span>
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Vérifiez et validez les rectifications d'horaires demandées par les agents
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchCorrections(true)}
          disabled={refreshing}
          className="p-2.5 self-start md:self-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          title="Actualiser les demandes"
        >
          <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
        </button>
      </div>

      {/* Stats and Filter Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div 
          onClick={() => setStatusFilter('EN_ATTENTE')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'EN_ATTENTE'
              ? 'bg-amber-50/80 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">En Attente</span>
            <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center font-bold text-xs">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-2">{pendingCount}</p>
        </div>

        <div 
          onClick={() => setStatusFilter('APPROUVEE')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'APPROUVEE'
              ? 'bg-emerald-50/80 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-700 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Approuvées</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 flex items-center justify-center font-bold text-xs">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">{approvedCount}</p>
        </div>

        <div 
          onClick={() => setStatusFilter('REJETEE')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'REJETEE'
              ? 'bg-red-50/80 border-red-300 dark:bg-red-950/40 dark:border-red-700 shadow-sm'
              : 'bg-white dark:bg-[#1E293B] border-gray-100 dark:border-gray-800 hover:border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">Refusées</span>
            <span className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-300 flex items-center justify-center font-bold text-xs">
              <XCircle className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-red-600 dark:text-red-400 mt-2">{rejectedCount}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1E293B] p-4 rounded-2xl border border-gray-100 dark:border-gray-800 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par agent, date (YYYY-MM-DD), motif..."
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setStatusFilter('EN_ATTENTE')}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              statusFilter === 'EN_ATTENTE'
                ? 'bg-[#110195] text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            En Attente ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              statusFilter === 'ALL'
                ? 'bg-[#110195] text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            Toutes ({corrections.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('APPROUVEE')}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              statusFilter === 'APPROUVEE'
                ? 'bg-[#110195] text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            Approuvées ({approvedCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('REJETEE')}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              statusFilter === 'REJETEE'
                ? 'bg-[#110195] text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
          >
            Refusées ({rejectedCount})
          </button>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800/80 p-1 rounded-xl border border-gray-200 dark:border-gray-700 shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
            }`}
            title="Vue Tableau avec colonnes détaillées"
          >
            <List className="w-4 h-4" />
            <span className="hidden sm:inline">Tableau</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              viewMode === 'cards'
                ? 'bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
            }`}
            title="Vue Cartes"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">Cartes</span>
          </button>
        </div>
      </div>

      {/* Corrections List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-100 dark:border-gray-800">
          <Loader2 className="w-10 h-10 animate-spin text-[#FC9905] mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Chargement des demandes de correction...</p>
        </div>
      ) : filteredCorrections.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-100 dark:border-gray-800 text-gray-500 dark:text-gray-400">
          <FileCheck2 className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-base font-semibold">Aucune demande de correction trouvée</p>
          <p className="text-xs text-gray-400 mt-1">Toutes les demandes de correction ont été traitées.</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4">Agent</th>
                  <th className="py-3.5 px-3">Date</th>
                  <th className="py-3.5 px-3">Type</th>
                  <th className="py-3.5 px-3 bg-purple-50/60 dark:bg-purple-950/20 text-purple-900 dark:text-purple-300">
                    <div className="flex items-center gap-1">
                      <RotateCw className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>Heure originale</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-3 bg-blue-50/60 dark:bg-blue-950/20 text-blue-900 dark:text-blue-300">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#110195] dark:text-[#FC9905]" />
                      <span>Heure souhaitée</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-3">
                    <div className="flex items-center gap-1">
                      <Send className="w-3 h-3 text-amber-600" />
                      <span>Heure demande</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4 min-w-[180px]">Motif</th>
                  <th className="py-3.5 px-3">Statut</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60 font-medium">
                {filteredCorrections.map((item) => {
                  const isPending = item.statut === 'EN_ATTENTE';
                  const isApproved = item.statut === 'APPROUVEE';
                  const isRejected = item.statut === 'REJETEE';
                  const isTypeIn = item.type === 'IN';

                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/50 transition-colors">
                      {/* Agent */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#110195] to-[#FC9905] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                            {(item.agent_prenom?.[0] || 'A')}{(item.agent_nom?.[0] || '')}
                          </div>
                          <div>
                            <span className="font-bold text-gray-900 dark:text-white block leading-tight">
                              {item.agent_prenom} {item.agent_nom}
                            </span>
                            <span className="text-[10px] text-gray-400 block truncate max-w-[120px]">
                              {item.agent_email || item.agent_role}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 font-mono font-bold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                        {item.date}
                      </td>

                      {/* Type */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          isTypeIn
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                        }`}>
                          {isTypeIn ? 'ARRIVÉE (IN)' : 'DÉPART (OUT)'}
                        </span>
                      </td>

                      {/* Heure originale */}
                      <td className="py-3 px-3 bg-purple-50/40 dark:bg-purple-950/10 font-mono font-extrabold text-purple-900 dark:text-purple-200 whitespace-nowrap">
                        {formatTimeDisplay(item.heure_originale)}
                      </td>

                      {/* Heure souhaitée */}
                      <td className="py-3 px-3 bg-blue-50/40 dark:bg-blue-950/10 font-mono font-extrabold text-[#110195] dark:text-[#FC9905] whitespace-nowrap">
                        {formatTimeDisplay(item.heure_souhaitee)}
                      </td>

                      {/* Heure de la demande */}
                      <td className="py-3 px-3 text-gray-500 dark:text-gray-400 font-mono text-[11px] whitespace-nowrap">
                        {formatDateTime(item.created_at)}
                      </td>

                      {/* Motif */}
                      <td className="py-3 px-4 text-gray-600 dark:text-gray-300 italic text-[11px] max-w-xs truncate" title={item.motif}>
                        {item.motif || '—'}
                      </td>

                      {/* Statut */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          isPending 
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : isApproved
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                        }`}>
                          {isPending && <Clock className="w-3 h-3 text-amber-600" />}
                          {isApproved && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          {isRejected && <X className="w-3 h-3 text-red-600" />}
                          <span>{isPending ? 'En attente' : isApproved ? 'Approuvée' : 'Refusée'}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApprove(item)}
                              disabled={processingId === item.id}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-xs disabled:opacity-50 cursor-pointer"
                              title="Approuver cette correction"
                            >
                              {processingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Approuver</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenReject(item)}
                              disabled={processingId === item.id}
                              className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                              title="Rejeter cette correction"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Rejeter</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-[11px] italic">Traité</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredCorrections.map((item) => {
            const isPending = item.statut === 'EN_ATTENTE';
            const isApproved = item.statut === 'APPROUVEE';
            const isRejected = item.statut === 'REJETEE';
            const isTypeIn = item.type === 'IN';

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-5 rounded-2xl border bg-white dark:bg-[#1E293B] shadow-sm transition-all relative overflow-hidden ${
                  isPending 
                    ? 'border-amber-200/80 dark:border-amber-900/60 ring-1 ring-amber-400/20' 
                    : isApproved
                    ? 'border-emerald-200/80 dark:border-emerald-900/60'
                    : 'border-gray-200 dark:border-gray-800 opacity-80'
                }`}
              >
                {/* Status Indicator Stripe */}
                <div className={`absolute top-0 left-0 bottom-0 w-1.5 ${
                  isPending ? 'bg-amber-500' : isApproved ? 'bg-emerald-500' : 'bg-red-500'
                }`} />

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pl-2">
                  {/* Left: Agent & Request Details */}
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Avatar initials */}
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#110195] to-[#2A17B8] text-white font-bold flex items-center justify-center text-xs shadow-sm">
                        {item.agent_prenom?.[0] || 'A'}{item.agent_nom?.[0] || ''}
                      </div>

                      <div>
                        <h4 className="font-bold text-gray-900 dark:text-white text-base leading-tight">
                          {item.agent_prenom} {item.agent_nom}
                        </h4>
                        <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                          {item.agent_email}
                        </span>
                      </div>

                      {/* Type Badge */}
                      <span className={`ml-auto sm:ml-2 px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1.5 ${
                        isTypeIn
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-200 border border-blue-200 dark:border-blue-800'
                          : 'bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-200 border border-orange-200 dark:border-orange-800'
                      }`}>
                        <Clock className="w-3.5 h-3.5" />
                        <span>{isTypeIn ? 'ARRIVÉE (IN)' : 'DÉPART (OUT)'}</span>
                      </span>

                      {/* Status Badge */}
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                        isPending
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200'
                          : isApproved
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-200'
                      }`}>
                        {isPending && <Clock className="w-3 h-3 text-amber-600 animate-spin" />}
                        {isApproved && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                        {isRejected && <XCircle className="w-3 h-3 text-red-600" />}
                        <span>
                          {isPending ? 'En attente' : isApproved ? 'Approuvée' : 'Refusée'}
                        </span>
                      </span>
                    </div>

                    {/* Metadata: Date + Heure demandée + Heure originale + Heure de la demande */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs font-semibold pt-1">
                      {/* 1. Date */}
                      <div className="flex items-center gap-2.5 bg-gray-100 dark:bg-gray-800/80 px-3 py-2 rounded-xl">
                        <Calendar className="w-4 h-4 text-gray-500 shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-bold block">Date</span>
                          <strong className="text-gray-900 dark:text-white font-mono text-xs">{item.date}</strong>
                        </div>
                      </div>

                      {/* 2. Heure demandée */}
                      <div className="flex items-center gap-2.5 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 rounded-xl border border-blue-100 dark:border-blue-900/40">
                        <Clock className="w-4 h-4 text-[#110195] dark:text-[#FC9905] shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-blue-700 dark:text-blue-300 font-bold block">Heure demandée</span>
                          <strong className="text-base text-[#110195] dark:text-[#FC9905] font-bold font-mono">{formatTimeDisplay(item.heure_souhaitee)}</strong>
                        </div>
                      </div>

                      {/* 3. Heure originale du pointage */}
                      <div className="flex items-center gap-2.5 bg-purple-50 dark:bg-purple-950/40 px-3 py-2 rounded-xl border border-purple-100 dark:border-purple-900/40">
                        <RotateCw className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-purple-700 dark:text-purple-300 font-bold block">Heure originale</span>
                          <strong className="text-base text-purple-900 dark:text-purple-200 font-bold font-mono">{formatTimeDisplay(item.heure_originale)}</strong>
                        </div>
                      </div>

                      {/* 4. Heure de la demande (created_at) */}
                      <div className="flex items-center gap-2.5 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-xl border border-amber-100 dark:border-amber-900/40">
                        <Send className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-amber-300 font-bold block">Heure de la demande</span>
                          <strong className="text-xs text-amber-900 dark:text-amber-200 font-bold font-mono">{formatDateTime(item.created_at)}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Motif / Raison */}
                    <div className="p-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300">
                      <div className="flex items-center gap-1.5 font-bold text-gray-500 dark:text-gray-400 mb-1">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Motif fourni par l'agent :</span>
                      </div>
                      <p className="italic">« {item.motif || 'Aucun motif fourni'} »</p>
                    </div>

                    {/* Admin comment if already resolved */}
                    {item.commentaire_admin && (() => {
                      const cleanComment = item.commentaire_admin.replace(/\[Heure originale:\s*[^\]]+\]\s*/, '').trim();
                      if (!cleanComment) return null;
                      return (
                        <div className="p-2.5 bg-gray-100/70 dark:bg-gray-800/50 rounded-xl text-xs text-gray-600 dark:text-gray-300">
                          <strong>Remarque admin :</strong> {cleanComment}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Right: Actions */}
                  {isPending && (
                    <div className="flex items-center lg:flex-col gap-2.5 shrink-0 justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-gray-100 dark:border-gray-800">
                      <button
                        type="button"
                        onClick={() => handleApprove(item)}
                        disabled={processingId === item.id}
                        className="flex-1 lg:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        {processingId === item.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        <span>Approuver</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenReject(item)}
                        disabled={processingId === item.id}
                        className="flex-1 lg:flex-none px-4 py-2.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        <span>Rejeter</span>
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Reject Modal */}
      <AnimatePresence>
        {rejectingCorrection && (
          <div 
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget && processingId !== rejectingCorrection.id) {
                setRejectingCorrection(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-lg border border-gray-100 dark:border-gray-800 p-6 relative overflow-hidden text-left"
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center font-bold">
                    <X className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      Rejeter la demande de correction
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Pour {rejectingCorrection.agent_prenom} {rejectingCorrection.agent_nom} ({rejectingCorrection.date})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectingCorrection(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {rejectError && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300 font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{rejectError}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                    Motif du refus <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={rejectReason}
                    onChange={(e) => {
                      setRejectReason(e.target.value);
                      setRejectError(null);
                    }}
                    placeholder="Ex: Justification insuffisante, heure non cohérente avec les logs du bâtiment..."
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectingCorrection(null)}
                    disabled={processingId === rejectingCorrection.id}
                    className="px-4 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-700 dark:text-gray-300 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReject}
                    disabled={processingId === rejectingCorrection.id}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {processingId === rejectingCorrection.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Envoi du refus...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Confirmer le refus</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
