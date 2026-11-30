import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { getSuperAdminSession } from '../../ProtectedRoute';
import { projectHistoryService } from '../../services/projectHistoryService';
import { projectCredentialsService } from '../../services/projectCredentialsService';
import { supabase } from '../../lib/supabase';
import { 
  History, 
  Search, 
  FilterX, 
  RotateCw, 
  Download, 
  UserCheck, 
  PlusCircle, 
  Edit3, 
  Trash2, 
  Clock, 
  Calendar, 
  FileText, 
  CheckCircle2, 
  Loader2,
  Eye,
  X,
  RotateCcw,
  Check,
  Lock,
  ShieldCheck
} from 'lucide-react';
import { useLanguage } from '../../LanguageContext';
import { revertHistoryModification } from '../../utils/historyHelper';
import { HistoryItem } from '../../types/settings';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';

// Component to render formatted details with visual change diffs
function FormattedDetails({ details, isFr }: { details: string; isFr: boolean }) {
  if (!details) return <span className="text-gray-400 italic">{isFr ? 'Aucun détail' : 'No details'}</span>;

  const lines = details.split('\n');

  return (
    <div className="space-y-2.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        // Matches diff line: e.g. • Nom de l'agent : "John" ➔ "Paul"
        const diffMatch = trimmed.match(/^•?\s*(.+?)\s*:\s*"?([^"]*?)"?\s*➔\s*"?([^"]*?)"?$/);
        if (diffMatch) {
          const [, fieldName, oldVal, newVal] = diffMatch;
          return (
            <div 
              key={idx} 
              className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/60 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-gray-800 dark:text-gray-200">
                  {fieldName}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded">
                  {isFr ? 'Modifié' : 'Changed'}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 line-through border border-rose-200 dark:border-rose-800/40">
                  {oldVal || (isFr ? 'Non spécifié' : 'Unspecified')}
                </span>
                <span className="text-gray-400 font-bold text-sm">➔</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800/40">
                  {newVal || (isFr ? 'Non spécifié' : 'Unspecified')}
                </span>
              </div>
            </div>
          );
        }

        // Bullet point line
        if (trimmed.startsWith('•')) {
          return (
            <div key={idx} className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-2 pl-1 bg-gray-50 dark:bg-gray-800/40 p-2 rounded-lg">
              <span className="text-[#FC9905] font-bold shrink-0">•</span>
              <span className="font-medium">{trimmed.substring(1).trim()}</span>
            </div>
          );
        }

        // Title / Header line
        return (
          <div key={idx} className="font-bold text-sm text-gray-900 dark:text-white pb-1 border-b border-gray-100 dark:border-gray-800">
            {trimmed}
          </div>
        );
      })}
    </div>
  );
}

export default function SettingsHistoryTab() {
  const session = getSuperAdminSession();
  const isSuperAdmin = session?.role === 'Super Admin' || session?.role === 'Supreme Admin';
  const [isClearing, setIsClearing] = useState(false);
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('All');
  const [userFilter, setUserFilter] = useState('All');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);

  // Rollback modal & state
  const [rollbackTarget, setRollbackTarget] = useState<HistoryItem | null>(null);
  const [rollbackPin, setRollbackPin] = useState('');
  const [rollbackPinError, setRollbackPinError] = useState('');
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const executeClearHistory = async () => {
    if (!isSuperAdmin) {
      setToastMessage({
        type: 'error',
        text: isFr ? "Action réservée exclusivement aux Super Admins." : "Action restricted to Super Admins only."
      });
      setShowClearConfirmModal(false);
      return;
    }
    setIsClearing(true);
    try {
      await projectHistoryService.clearAllHistory();
      setHistory([]);
      setShowClearConfirmModal(false);
      setToastMessage({
        type: 'success',
        text: isFr ? "L'historique a été vidé avec succès." : "History cleared successfully."
      });
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage({
        type: 'error',
        text: getUserFriendlyErrorMessage(err, isFr ? "Erreur lors de la suppression de l'historique." : "Failed to clear history.")
      });
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setIsClearing(false);
    }
  };

  const fetchHistory = async (showRefreshSpinner = false) => {
    if (showRefreshSpinner) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const items = await projectHistoryService.getAllHistory(500);
      setHistory(items as HistoryItem[]);
    } catch (err) {
      console.error('Erreur lors du chargement de l\'historique:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Compute latest un-reverted modification per project
  const latestModificationPerProject = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of history) {
      if (
        (item.action === 'MODIFIER' || item.action.includes('MODIF') || item.action.includes('UPDATE')) &&
        !item.isReverted &&
        item.previousState &&
        item.projectId &&
        !map.has(item.projectId)
      ) {
        map.set(item.projectId, item.id);
      }
    }
    return map;
  }, [history]);

  // Compute global latest un-reverted modification
  const latestGlobalModifiableItem = useMemo(() => {
    return history.find(item => 
      (item.action === 'MODIFIER' || item.action.includes('MODIF') || item.action.includes('UPDATE')) &&
      !item.isReverted &&
      item.previousState &&
      item.projectId
    );
  }, [history]);

  // Unique list of users for dropdown filter
  const uniqueUsers = useMemo(() => {
    const set = new Set<string>();
    history.forEach(item => {
      if (item.nom) set.add(item.nom);
    });
    return Array.from(set).sort();
  }, [history]);

  // Statistics
  const totalCount = history.length;
  const modifyCount = history.filter(h => (h.action || '').toUpperCase().includes('MODIF') || (h.action || '').toUpperCase().includes('UPDATE')).length;
  const addCount = history.filter(h => (h.action || '').toUpperCase().includes('AJOUT') || (h.action || '').toUpperCase().includes('ADD')).length;
  const deleteCount = history.filter(h => (h.action || '').toUpperCase().includes('EFFAC') || (h.action || '').toUpperCase().includes('SUPPR') || (h.action || '').toUpperCase().includes('DELETE')).length;
  const rollbackCount = history.filter(h => (h.action || '').toUpperCase().includes('RETOUR') || (h.action || '').toUpperCase().includes('ANNUL')).length;
  const downloadCount = history.filter(h => (h.action || '').toUpperCase().includes('DOWNLOAD') || (h.action || '').toUpperCase().includes('PDF') || (h.action || '').toUpperCase().includes('TÉLÉCHARG') || (h.action || '').toUpperCase().includes('TELECHARG')).length;
  const loginCount = history.filter(h => (h.action || '').toUpperCase().includes('CONNEXION') || (h.action || '').toUpperCase().includes('CONNECT') || (h.action || '').toUpperCase().includes('LOGIN') || (h.action || '').toUpperCase().includes('SETTINGS')).length;

  // Filtering & Sorting
  const filteredHistory = useMemo(() => {
    return history
      .filter(item => {
        const matchesSearch = 
          item.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.details.toLowerCase().includes(searchQuery.toLowerCase());

        const act = (item.action || '').toUpperCase();
        const matchesAction = 
          actionFilter === 'All' ||
          (actionFilter === 'ADD' && (act.includes('AJOUT') || act.includes('ADD') || act.includes('CRÉATION') || act.includes('CREATION'))) ||
          (actionFilter === 'EDIT' && (act.includes('MODIF') || act.includes('UPDATE'))) ||
          (actionFilter === 'DELETE' && (act.includes('EFFAC') || act.includes('SUPPR') || act.includes('DELETE'))) ||
          (actionFilter === 'ROLLBACK' && (act.includes('RETOUR') || act.includes('ANNUL') || act.includes('REVERT') || act.includes('ROLLBACK'))) ||
          (actionFilter === 'DOWNLOAD' && (act.includes('DOWNLOAD') || act.includes('PDF') || act.includes('TÉLÉCHARG') || act.includes('TELECHARG'))) ||
          (actionFilter === 'LOGIN' && (act.includes('CONNEXION') || act.includes('CONNECT') || act.includes('LOGIN') || act.includes('SETTINGS')));

        const matchesUser = userFilter === 'All' || item.nom === userFilter;

        return matchesSearch && matchesAction && matchesUser;
      })
      .sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      });
  }, [history, searchQuery, actionFilter, userFilter, sortOrder]);

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return isoString;
      return new Intl.DateTimeFormat(isFr ? 'fr-FR' : 'en-US', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(date);
    } catch {
      return isoString;
    }
  };

  const getRelativeTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return isFr ? "À l'instant" : "Just now";
      if (diffMins < 60) return isFr ? `Il y a ${diffMins} min` : `${diffMins}m ago`;
      if (diffHours < 24) return isFr ? `Il y a ${diffHours} h` : `${diffHours}h ago`;
      if (diffDays === 1) return isFr ? "Hier" : "Yesterday";
      return isFr ? `Il y a ${diffDays} jours` : `${diffDays}d ago`;
    } catch {
      return '';
    }
  };

  const getActionBadge = (actionStr: string, isReverted?: boolean) => {
    const act = (actionStr || '').toUpperCase();
    if (act.includes('DOWNLOAD') || act.includes('PDF') || act.includes('TÉLÉCHARG') || act.includes('TELECHARG')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cyan-100 text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border dark:border-cyan-800/40">
          <Download className="w-3.5 h-3.5" />
          {isFr ? 'Téléchargement' : 'PDF Download'}
        </span>
      );
    }
    if (act.includes('CONNEXION') || act.includes('CONNECT') || act.includes('LOGIN') || act.includes('SETTINGS') || act.includes('PARAM')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border dark:border-indigo-800/40">
          <ShieldCheck className="w-3.5 h-3.5" />
          {isFr ? 'Connexion' : 'Login'}
        </span>
      );
    }
    if (act.includes('RETOUR') || act.includes('ANNUL') || act.includes('REVERT') || act.includes('ROLLBACK')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300 dark:border dark:border-purple-800/40">
          <RotateCcw className="w-3.5 h-3.5" />
          {isFr ? 'Retour en arrière' : 'Rollback'}
        </span>
      );
    }
    if (act.includes('AJOUT') || act.includes('ADD') || act.includes('CRÉATION') || act.includes('CREATION')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border dark:border-emerald-800/40">
          <PlusCircle className="w-3.5 h-3.5" />
          {isFr ? 'Ajout' : 'Addition'}
        </span>
      );
    }
    if (act.includes('EFFAC') || act.includes('SUPPR') || act.includes('DELETE') || act.includes('SUPPRESSION')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:border dark:border-rose-800/40">
          <Trash2 className="w-3.5 h-3.5" />
          {isFr ? 'Suppression' : 'Deletion'}
        </span>
      );
    }
    if (isReverted) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 line-through opacity-80 border border-amber-300 dark:border-amber-800/50">
          <Edit3 className="w-3.5 h-3.5" />
          {isFr ? 'Modif. (Annulée)' : 'Edit (Reverted)'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:border dark:border-blue-800/40">
        <Edit3 className="w-3.5 h-3.5" />
        {isFr ? 'Modification' : 'Modification'}
      </span>
    );
  };

  const exportToCSV = () => {
    if (filteredHistory.length === 0) return;
    const headers = ['ID', 'Date', 'Utilisateur', 'Action', 'Details', 'Annulee'];
    const rows = filteredHistory.map(item => [
      `"${item.id}"`,
      `"${item.date}"`,
      `"${item.nom.replace(/"/g, '""')}"`,
      `"${item.action.replace(/"/g, '""')}"`,
      `"${item.details.replace(/"/g, '""')}"`,
      `"${item.isReverted ? 'OUI' : 'NON'}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `history_export_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Execute Rollback after PIN Verification
  const handleExecuteRollback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollbackTarget) return;

    setRollbackPinError('');
    setIsRollingBack(true);

    try {
      const trimmedPin = rollbackPin.trim();
      if (!trimmedPin) {
        setRollbackPinError(isFr ? 'Veuillez saisir votre code PIN.' : 'Please enter your PIN code.');
        setIsRollingBack(false);
        return;
      }

      // Check credentials in Supabase
      const userDoc = await projectCredentialsService.verifyPin(trimmedPin);

      if (!userDoc) {
        setRollbackPinError(isFr ? 'Code PIN incorrect. Autorisation refusée.' : 'Invalid PIN code. Authorization denied.');
        setIsRollingBack(false);
        return;
      }

      const verifiedUser = {
        nameUser: userDoc.name_user || userDoc.nameUser || userDoc.name || 'Utilisateur',
        ...userDoc
      };

      const result = await revertHistoryModification(rollbackTarget, verifiedUser);

      if (result.success) {
        setToastMessage({ text: result.message, type: 'success' });
        setRollbackTarget(null);
        setRollbackPin('');
        setSelectedItem(null);
        await fetchHistory(true);
        setTimeout(() => setToastMessage(null), 5000);
      } else {
        setRollbackPinError(result.message);
      }
    } catch (err: any) {
      setRollbackPinError(getUserFriendlyErrorMessage(err, isFr ? "Erreur lors de l'exécution du retour en arrière." : "Error executing rollback."));
    } finally {
      setIsRollingBack(false);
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
            className="fixed top-6 right-6 z-50 max-w-md p-4 rounded-2xl bg-emerald-600 text-white shadow-2xl flex items-center gap-3 border border-emerald-400"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium">{toastMessage.text}</p>
            <button 
              onClick={() => setToastMessage(null)}
              className="p-1 hover:bg-emerald-700 rounded-lg ml-auto text-emerald-100"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & Quick stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            <History className="w-7 h-7 text-[#FC9905]" />
            {isFr ? "Historique & Journal d'Audit" : "History & Audit Log"}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isFr 
              ? "Consultez l'historique complet des modifications et effectuez des retours en arrière sécurisés." 
              : "Inspect activity history and perform safe rollbacks with PIN authorization."}
          </p>
        </div>

        {/* Quick Stats Grid */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 text-xs font-bold border border-blue-200/60 dark:border-blue-800/40">
            {totalCount} {isFr ? 'Entrées' : 'Logs'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 text-xs font-bold border border-amber-200/60 dark:border-amber-800/40">
            {modifyCount} {isFr ? 'Modifs' : 'Edits'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 text-xs font-bold border border-purple-200/60 dark:border-purple-800/40">
            {rollbackCount} {isFr ? 'Retours' : 'Rollbacks'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300 text-xs font-bold border border-cyan-200/60 dark:border-cyan-800/40">
            {downloadCount} {isFr ? 'Téléchargements' : 'Downloads'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 text-xs font-bold border border-indigo-200/60 dark:border-indigo-800/40">
            {loginCount} {isFr ? 'Connexions' : 'Logins'}
          </span>
        </div>
      </div>

      {/* Fast Rollback Banner */}
      {!isLoading && latestGlobalModifiableItem && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent dark:from-amber-950/40 dark:via-orange-950/20 dark:to-transparent border border-amber-200 dark:border-amber-800/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FC9905] text-white flex items-center justify-center shadow-md shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC9905]">
                  {isFr ? "Dernière modification enregistrée" : "Latest modification"}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  • {getRelativeTime(latestGlobalModifiableItem.date)}
                </span>
              </div>
              <p className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                {latestGlobalModifiableItem.nom} — <span className="font-normal text-gray-600 dark:text-gray-300">{latestGlobalModifiableItem.details.split('\n')[0]}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
            <button
              onClick={() => setSelectedItem(latestGlobalModifiableItem)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/80 transition-all flex items-center justify-center gap-1.5 flex-1 md:flex-initial"
            >
              <Eye className="w-3.5 h-3.5 text-gray-400" />
              {isFr ? "Détails" : "Inspect"}
            </button>

            <button
              onClick={() => {
                setRollbackTarget(latestGlobalModifiableItem);
                setRollbackPin('');
                setRollbackPinError('');
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#FC9905] hover:bg-amber-600 text-white shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 flex-1 md:flex-initial"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isFr ? "Annuler cette modification" : "Rollback Edit"}
            </button>
          </div>
        </motion.div>
      )}

      {/* Filter and Action Bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          
          {/* Search Box */}
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? "Rechercher un collaborateur, une action..." : "Search user, action, diffs..."}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-[#110195] outline-none"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <FilterX className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
            {/* Action Filter */}
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 outline-none"
            >
              <option value="All">{isFr ? "Toutes les actions" : "All Actions"}</option>
              <option value="EDIT">{isFr ? "Modifications" : "Modifications"}</option>
              <option value="ROLLBACK">{isFr ? "Retours en arrière" : "Rollbacks"}</option>
              <option value="ADD">{isFr ? "Ajouts" : "Additions"}</option>
              <option value="DELETE">{isFr ? "Suppressions" : "Deletions"}</option>
              <option value="DOWNLOAD">{isFr ? "Téléchargements PDF" : "PDF Downloads"}</option>
              <option value="LOGIN">{isFr ? "Connexions aux Paramètres" : "Settings Logins"}</option>
            </select>

            {/* User Filter */}
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="px-3 py-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 outline-none"
            >
              <option value="All">{isFr ? "Tous les collaborateurs" : "All Users"}</option>
              {uniqueUsers.map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>

            {/* Sort Toggle */}
            <button
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="px-3 py-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#FC9905]" />
              <span>{sortOrder === 'desc' ? (isFr ? "Récents" : "Newest") : (isFr ? "Anciens" : "Oldest")}</span>
            </button>

            {/* Refresh Button */}
            <button
              onClick={() => fetchHistory(true)}
              disabled={isRefreshing}
              className="p-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 disabled:opacity-50"
              title={isFr ? "Actualiser" : "Refresh"}
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
            </button>

            {/* Clear History Button (Super Admin Only) */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(true)}
                disabled={isClearing || history.length === 0}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200/60 dark:border-rose-800/50 disabled:opacity-50 shadow-xs"
                title={isFr ? "Effacer tout l'historique d'audit (Super Admin uniquement)" : "Clear all audit history (Super Admin only)"}
              >
                {isClearing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{isFr ? "Vider l'historique" : "Clear History"}</span>
              </button>
            )}

            {/* Export CSV */}
            <button
              onClick={exportToCSV}
              className="px-3.5 py-2 bg-[#110195] hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isFr ? "Exporter CSV" : "Export"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#FC9905] animate-spin" />
            <p className="text-sm font-medium text-gray-500">
              {isFr ? "Chargement de l'historique..." : "Loading history..."}
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-3" />
            <h4 className="text-base font-bold text-gray-900 dark:text-white mb-1">
              {isFr ? "Aucune entrée trouvée" : "No entries found"}
            </h4>
            <p className="text-xs text-gray-500">
              {isFr ? "Modifiez vos filtres de recherche." : "Try adjusting your search filters."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 text-xs uppercase font-semibold">
                <tr>
                  <th className="px-5 py-3.5">{isFr ? "Date & Heure" : "Date & Time"}</th>
                  <th className="px-5 py-3.5">{isFr ? "Collaborateur" : "User"}</th>
                  <th className="px-5 py-3.5">{isFr ? "Action" : "Action"}</th>
                  <th className="px-5 py-3.5">{isFr ? "Détails" : "Details"}</th>
                  <th className="px-5 py-3.5 text-right">{isFr ? "Actions" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredHistory.map((item) => {
                  const isProjectLatestMod = item.projectId && latestModificationPerProject.get(item.projectId) === item.id;
                  const isEligibleForRollback = isProjectLatestMod && (item.action.includes('MODIF') || item.action.includes('UPDATE')) && !item.isReverted && item.previousState;

                  return (
                    <tr 
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-semibold text-gray-900 dark:text-white text-xs">
                            {formatDate(item.date)}
                          </span>
                          <span className="text-[11px] text-gray-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {getRelativeTime(item.date)}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#110195] text-white font-bold text-xs flex items-center justify-center uppercase shadow-xs">
                            {item.nom.charAt(0) || 'U'}
                          </div>
                          <div>
                            <span className="font-semibold text-gray-900 dark:text-white text-xs block">
                              {item.nom}
                            </span>
                            <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                              <UserCheck className="w-3 h-3" />
                              {isFr ? 'Vérifié' : 'Verified'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {getActionBadge(item.action, item.isReverted)}
                      </td>

                      <td className="px-5 py-3.5 max-w-xs sm:max-w-md">
                        <div className="text-gray-700 dark:text-gray-300 font-medium text-xs flex items-center gap-1.5" title={item.details}>
                          <span className="truncate">{item.details.split('\n')[0]}</span>
                          {item.details.includes('\n') && (
                            <span className="shrink-0 text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">
                              +{item.details.split('\n').filter(l => l.trim().startsWith('•')).length || 1}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {isEligibleForRollback && (
                            <button
                              onClick={() => {
                                setRollbackTarget(item);
                                setRollbackPin('');
                                setRollbackPinError('');
                              }}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 hover:bg-[#FC9905] hover:text-white border border-amber-200 transition-all flex items-center gap-1 shadow-xs"
                              title={isFr ? "Annuler cette modification" : "Rollback edit"}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isFr ? "Retour" : "Rollback"}</span>
                            </button>
                          )}

                          {item.isReverted && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-gray-100 text-gray-500 flex items-center gap-1">
                              <Check className="w-3 h-3 text-emerald-500" />
                              {isFr ? "Annulée" : "Reverted"}
                            </span>
                          )}

                          <button
                            onClick={() => setSelectedItem(item)}
                            className="p-1 text-gray-400 hover:text-[#FC9905] rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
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

      {/* Inspect Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-lg overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#FC9905] flex items-center justify-center">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {isFr ? "Détails de l'opération" : "Operation Details"}
                    </h3>
                    <p className="text-xs text-gray-400">ID: {selectedItem.id}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedItem(null)} className="p-1 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">{isFr ? "Auteur" : "Author"}</span>
                    <p className="font-bold text-sm text-gray-900 dark:text-white mt-0.5">{selectedItem.nom}</p>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">{isFr ? "Date" : "Date"}</span>
                    <p className="font-semibold text-xs text-gray-800 dark:text-gray-200 mt-0.5">{formatDate(selectedItem.date)}</p>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase">{isFr ? "Modifications & Diff" : "Diffs"}</span>
                  <div className="mt-1.5 p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl max-h-64 overflow-y-auto">
                    <FormattedDetails details={selectedItem.details} isFr={isFr} />
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold"
                >
                  {isFr ? "Fermer" : "Close"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rollback Verification Modal */}
      <AnimatePresence>
        {rollbackTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-amber-200 dark:border-amber-800/60 w-full max-w-md overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 to-transparent">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FC9905] text-white flex items-center justify-center shadow-md">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {isFr ? "Confirmation du retour en arrière" : "Confirm Rollback"}
                    </h3>
                    <p className="text-xs text-gray-500">{isFr ? "Autorisation requise" : "Authorization required"}</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setRollbackTarget(null);
                    setRollbackPin('');
                    setRollbackPinError('');
                  }}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleExecuteRollback} className="p-5 space-y-4">
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  {isFr 
                    ? "Cette action va rétablir immédiatement les anciennes valeurs du projet et enregistrer un journal d'annulation."
                    : "This will revert the project to its previous state and record a rollback audit log."}
                </p>

                {rollbackPinError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-semibold">
                    {rollbackPinError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                    {isFr ? "Entrez votre code PIN (6 chiffres)" : "Enter PIN (6 digits)"}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="password"
                      maxLength={6}
                      value={rollbackPin}
                      onChange={(e) => {
                        setRollbackPin(e.target.value.replace(/[^0-9]/g, ''));
                        setRollbackPinError('');
                      }}
                      placeholder="••••••"
                      className="w-full pl-9 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-mono text-center tracking-widest text-base font-bold outline-none focus:ring-2 focus:ring-[#FC9905]"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRollbackTarget(null);
                      setRollbackPin('');
                      setRollbackPinError('');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                  >
                    {isFr ? "Annuler" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={isRollingBack || rollbackPin.length < 4}
                    className="px-4 py-2 bg-[#FC9905] hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                  >
                    {isRollingBack ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    <span>{isFr ? "Confirmer le retour" : "Confirm"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clear History Confirmation Modal */}
      <AnimatePresence>
        {showClearConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-rose-200 dark:border-rose-900/60 w-full max-w-md overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-rose-500/10 to-transparent">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-md">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {isFr ? "Vider l'historique d'audit" : "Clear Audit History"}
                    </h3>
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                      {isFr ? "Action irréversible" : "Irreversible action"}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowClearConfirmModal(false)}
                  disabled={isClearing}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {isFr 
                    ? `Êtes-vous sûr de vouloir supprimer définitivement la totalité de l'historique (${history.length} enregistrements) ? Cette opération est définitive et ne pourra pas être annulée.` 
                    : `Are you sure you want to permanently delete the entire audit history (${history.length} entries)? This action cannot be undone.`}
                </p>

                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
                  <Trash2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    {isFr
                      ? "Tous les journaux de modifications, connexions, téléchargements et annulations seront définitivement effacés."
                      : "All logs of project modifications, logins, downloads, and rollbacks will be wiped."}
                  </span>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={() => setShowClearConfirmModal(false)}
                    className="px-4 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors cursor-pointer"
                  >
                    {isFr ? "Annuler" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={executeClearHistory}
                    className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    <span>{isClearing ? (isFr ? "Suppression..." : "Clearing...") : (isFr ? "Confirmer le vidage" : "Confirm Clear")}</span>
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
