import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, getDocs, query, orderBy, limit, where } from 'firebase/firestore';
import { db } from './firebase';
import { 
  History, 
  Search, 
  FilterX, 
  ArrowLeft, 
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
  AlertCircle,
  Loader2,
  Eye,
  X,
  RotateCcw,
  Lock,
  ShieldAlert,
  Check
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from './LanguageContext';
import Navbar from './Navbar';
import { revertHistoryModification } from './utils/historyHelper';
import { MESSAGES } from './utils/messages';
import { getUserFriendlyErrorMessage } from './utils/errorHandler';

interface HistoryItem {
  id: string;
  nom: string;
  date: string;
  action: string;
  details: string;
  projectId?: string;
  previousState?: any;
  newState?: any;
  isReverted?: boolean;
  revertedAt?: string;
  revertedBy?: string;
}

// Component to render formatted details with visual change diffs
function FormattedDetails({ details, isFr }: { details: string; isFr: boolean }) {
  if (!details) return <span className="text-gray-400 italic">{isFr ? 'Aucun détail' : 'No details'}</span>;

  const lines = details.split('\n');

  return (
    <div className="space-y-2.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        // Matches diff line: e.g. • Nom de l'agent : "John" ➔ "Paul" or • Horaire : "9h" ➔ "10h"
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

export default function HistoryPage() {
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
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const ensureStringDate = (val: any): string => {
    if (!val) return new Date().toISOString();
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
      if (typeof val.toDate === 'function') {
        return val.toDate().toISOString();
      }
      if (typeof val.seconds === 'number') {
        return new Date(val.seconds * 1000).toISOString();
      }
    }
    return String(val);
  };

  const fetchHistory = async (showRefreshSpinner = false) => {
    if (showRefreshSpinner) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const q = query(collection(db, 'history'), orderBy('date', 'desc'), limit(200));
      const snap = await getDocs(q);
      const items: HistoryItem[] = snap.docs.map(doc => {
        const data = doc.data();
        const parsedDate = ensureStringDate(data.date || data.timestamp);
        return {
          id: doc.id,
          nom: data.nom || data.nameUser || data.userName || 'Utilisateur inconnu',
          date: parsedDate,
          action: data.action || 'MODIFIER',
          details: data.details || data.description || 'Détails non spécifiés',
          projectId: data.projectId,
          previousState: data.previousState,
          newState: data.newState,
          isReverted: !!data.isReverted,
          revertedAt: data.revertedAt ? ensureStringDate(data.revertedAt) : undefined,
          revertedBy: data.revertedBy
        };
      });
      setHistory(items);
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
    const map = new Map<string, string>(); // projectId -> historyId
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
  const modifyCount = history.filter(h => h.action.includes('MODIF') || h.action.includes('UPDATE')).length;
  const addCount = history.filter(h => h.action.includes('AJOUT') || h.action.includes('ADD')).length;
  const deleteCount = history.filter(h => h.action.includes('EFFAC') || h.action.includes('SUPPR') || h.action.includes('DELETE')).length;
  const rollbackCount = history.filter(h => h.action.includes('RETOUR') || h.action.includes('ANNUL')).length;

  // Filtering & Sorting
  const filteredHistory = useMemo(() => {
    return history
      .filter(item => {
        const matchesSearch = 
          item.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.details.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesAction = 
          actionFilter === 'All' ||
          (actionFilter === 'ADD' && (item.action.includes('AJOUT') || item.action.includes('ADD'))) ||
          (actionFilter === 'EDIT' && (item.action.includes('MODIF') || item.action.includes('UPDATE'))) ||
          (actionFilter === 'DELETE' && (item.action.includes('EFFAC') || item.action.includes('SUPPR') || item.action.includes('DELETE'))) ||
          (actionFilter === 'ROLLBACK' && (item.action.includes('RETOUR') || item.action.includes('ANNUL')));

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
    if (actionStr.includes('RETOUR') || actionStr.includes('ANNUL') || actionStr.includes('REVERT')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300 dark:border dark:border-purple-800/40">
          <RotateCcw className="w-3.5 h-3.5" />
          {isFr ? 'Retour en arrière' : 'Rollback'}
        </span>
      );
    }
    if (actionStr.includes('AJOUT') || actionStr.includes('ADD')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border dark:border-emerald-800/40">
          <PlusCircle className="w-3.5 h-3.5" />
          {isFr ? 'Ajout' : 'Addition'}
        </span>
      );
    }
    if (actionStr.includes('EFFAC') || actionStr.includes('SUPPR') || actionStr.includes('DELETE')) {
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

      // Check credentials in Firestore
      const q = query(collection(db, 'credentials'), where('pinCode', '==', trimmedPin));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setRollbackPinError(isFr ? 'Code PIN incorrect. Autorisation refusée.' : 'Invalid PIN code. Authorization denied.');
        setIsRollingBack(false);
        return;
      }

      const verifiedUser = snapshot.docs[0].data();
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
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0] transition-colors duration-300">
      <Navbar />

      {/* TOAST ALERT */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-24 right-6 z-50 max-w-md p-4 rounded-2xl bg-emerald-600 text-white shadow-2xl flex items-center gap-3 border border-emerald-400"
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

      {/* HERO SECTION */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-[160px] pb-16 md:pt-[180px] md:pb-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.15),transparent)] pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-4xl"
          >
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <Link 
                to="/" 
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all backdrop-blur-md"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {isFr ? "Retour aux Projets" : "Back to Projects"}
              </Link>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FC9905]/30 text-white uppercase tracking-wider">
                <History className="w-3.5 h-3.5 text-[#FC9905]" /> 
                {isFr ? "Journal d'Audit & Restauration" : "Audit Trail & Rollback"}
              </span>
            </div>

            <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-tight mb-4">
              {isFr ? 'Historique & Annulation des Modifications' : 'History & Modification Rollback'}
            </h1>
            
            <p className="text-lg md:text-xl text-white/90 font-light leading-relaxed mb-8 max-w-3xl">
              {isFr 
                ? "Consultez l'historique complet des actions, inspectez le détail précis de chaque champ modifié et effectuez un retour en arrière sécurisé sur la dernière modification."
                : "View comprehensive activity history, inspect granular field-by-field diffs, and safely revert the latest modification with PIN verification."}
            </p>

            {/* Statistics Cards */}
            {!isLoading && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 bg-indigo-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <History className="w-4 h-4 text-indigo-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[11px] font-medium uppercase tracking-wider">{isFr ? "Total" : "Total"}</p>
                    <p className="text-xl font-bold text-white leading-tight">{totalCount}</p>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 bg-blue-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Edit3 className="w-4 h-4 text-blue-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[11px] font-medium uppercase tracking-wider">{isFr ? "Modifs" : "Edits"}</p>
                    <p className="text-xl font-bold text-white leading-tight">{modifyCount}</p>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 bg-purple-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4 text-purple-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[11px] font-medium uppercase tracking-wider">{isFr ? "Retours" : "Rollbacks"}</p>
                    <p className="text-xl font-bold text-white leading-tight">{rollbackCount}</p>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 bg-emerald-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <PlusCircle className="w-4 h-4 text-emerald-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[11px] font-medium uppercase tracking-wider">{isFr ? "Ajouts" : "Additions"}</p>
                    <p className="text-xl font-bold text-white leading-tight">{addCount}</p>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 bg-rose-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4 text-rose-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-[11px] font-medium uppercase tracking-wider">{isFr ? "Suppr." : "Deletions"}</p>
                    <p className="text-xl font-bold text-white leading-tight">{deleteCount}</p>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* LATEST MODIFICATION FAST ROLLBACK BANNER */}
        {!isLoading && latestGlobalModifiableItem && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent dark:from-amber-950/40 dark:via-orange-950/20 dark:to-transparent border border-amber-200 dark:border-amber-800/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FC9905] text-white flex items-center justify-center shadow-md shrink-0">
                <RotateCcw className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FC9905]">
                    {isFr ? "Dernière modification enregistrée" : "Latest recorded modification"}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    • {getRelativeTime(latestGlobalModifiableItem.date)}
                  </span>
                </div>
                <p className="font-bold text-gray-900 dark:text-white text-base">
                  {latestGlobalModifiableItem.nom} — <span className="font-normal text-gray-600 dark:text-gray-300">{latestGlobalModifiableItem.details.split('\n')[0]}</span>
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {isFr ? "Vous pouvez revenir en arrière et rétablir l'état antérieur de ce projet en un clic." : "You can revert back to the previous state of this project in one click."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 w-full md:w-auto">
              <button
                onClick={() => setSelectedItem(latestGlobalModifiableItem)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/80 transition-all flex items-center justify-center gap-2 flex-1 md:flex-initial"
              >
                <Eye className="w-4 h-4 text-gray-400" />
                {isFr ? "Voir le détail" : "Inspect"}
              </button>

              <button
                onClick={() => {
                  setRollbackTarget(latestGlobalModifiableItem);
                  setRollbackPin('');
                  setRollbackPinError('');
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FC9905] hover:bg-amber-600 text-white shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 flex-1 md:flex-initial"
              >
                <RotateCcw className="w-4 h-4" />
                {isFr ? "Annuler la dernière modification" : "Rollback Latest Edit"}
              </button>
            </div>
          </motion.div>
        )}

        {/* CONTROLS CARD: Search, Filters, Refresh, Export */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-6 mb-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            
            {/* Search Box */}
            <div className="relative w-full lg:w-96">
              <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isFr ? "Rechercher par nom, action, détails..." : "Search by user, action, details..."}
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all placeholder:text-gray-400"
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

            {/* Filter Buttons & Dropdowns */}
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-start lg:justify-end">
              
              {/* Action Filter */}
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 outline-none focus:ring-2 focus:ring-[#110195] transition-all"
              >
                <option value="All">{isFr ? "Toutes les actions" : "All Actions"}</option>
                <option value="EDIT">{isFr ? "Modifications" : "Modifications"}</option>
                <option value="ROLLBACK">{isFr ? "Retours en arrière" : "Rollbacks"}</option>
                <option value="ADD">{isFr ? "Ajouts" : "Additions"}</option>
                <option value="DELETE">{isFr ? "Suppressions" : "Deletions"}</option>
              </select>

              {/* User Filter */}
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 outline-none focus:ring-2 focus:ring-[#110195] transition-all"
              >
                <option value="All">{isFr ? "Tous les collaborateurs" : "All Users"}</option>
                {uniqueUsers.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>

              {/* Sort Order Toggle */}
              <button
                onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                className="px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-2"
                title={isFr ? "Trier par date" : "Sort by date"}
              >
                <Calendar className="w-4 h-4 text-[#FC9905]" />
                <span>{sortOrder === 'desc' ? (isFr ? "Plus récents" : "Newest first") : (isFr ? "Plus anciens" : "Oldest first")}</span>
              </button>

              {/* Refresh Button */}
              <button
                onClick={() => fetchHistory(true)}
                disabled={isRefreshing}
                className="p-2.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
                title={isFr ? "Actualiser" : "Refresh"}
              >
                <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}`} />
              </button>

              {/* Export CSV Button */}
              <button
                onClick={exportToCSV}
                className="px-4 py-2.5 bg-[#110195] hover:bg-blue-800 text-white rounded-xl text-sm font-medium shadow-sm transition-all flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>{isFr ? "Exporter CSV" : "Export CSV"}</span>
              </button>

            </div>
          </div>
        </div>

        {/* HISTORY TABLE CONTAINER */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
          {isLoading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-10 h-10 text-[#FC9905] animate-spin" />
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                {isFr ? "Chargement des journaux d'audit..." : "Loading audit trail..."}
              </p>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center px-4">
              <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 mb-4">
                <FileText className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                {isFr ? "Aucune entrée trouvée" : "No log entries found"}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
                {isFr 
                  ? "Aucun enregistrement ne correspond aux critères de recherche ou de filtre sélectionnés."
                  : "No history records match the selected search or filter criteria."}
              </p>
              {(searchQuery || actionFilter !== 'All' || userFilter !== 'All') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setActionFilter('All');
                    setUserFilter('All');
                  }}
                  className="mt-4 px-4 py-2 bg-gray-100 dark:bg-gray-800 text-sm font-medium rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-200 transition-colors"
                >
                  {isFr ? "Réinitialiser les filtres" : "Reset Filters"}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 text-xs uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-6 py-4">{isFr ? "Date & Heure" : "Date & Time"}</th>
                    <th className="px-6 py-4">{isFr ? "Collaborateur" : "Team Member"}</th>
                    <th className="px-6 py-4">{isFr ? "Action" : "Action"}</th>
                    <th className="px-6 py-4">{isFr ? "Détails des modifications" : "Modification Details"}</th>
                    <th className="px-6 py-4 text-right">{isFr ? "Actions" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredHistory.map((item) => {
                    const isProjectLatestMod = item.projectId && latestModificationPerProject.get(item.projectId) === item.id;
                    const isEligibleForRollback = isProjectLatestMod && (item.action.includes('MODIF') || item.action.includes('UPDATE')) && !item.isReverted && item.previousState;
                    const isOlderModification = (item.action.includes('MODIF') || item.action.includes('UPDATE')) && !item.isReverted && !isProjectLatestMod && item.previousState;

                    return (
                      <tr 
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors group"
                      >
                        {/* Date & Relative Time */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {formatDate(item.date)}
                            </span>
                            <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {getRelativeTime(item.date)}
                            </span>
                          </div>
                        </td>

                        {/* User */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#110195] to-[#FC9905] text-white font-bold text-xs flex items-center justify-center uppercase shrink-0 shadow-sm">
                              {item.nom.charAt(0) || 'U'}
                            </div>
                            <div>
                              <span className="font-medium text-gray-900 dark:text-white block">
                                {item.nom}
                              </span>
                              <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                <UserCheck className="w-3 h-3" />
                                {isFr ? 'Code PIN Vérifié' : 'PIN Verified'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Action Badge */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {getActionBadge(item.action, item.isReverted)}
                        </td>

                        {/* Details Preview */}
                        <td className="px-6 py-4 max-w-md">
                          <div className="text-gray-700 dark:text-gray-300 font-medium group-hover:text-[#110195] dark:group-hover:text-[#FC9905] transition-colors flex items-center gap-2" title={item.details}>
                            <span className="truncate">{item.details.split('\n')[0]}</span>
                            {item.details.includes('\n') && (
                              <span className="shrink-0 text-[10px] font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                                +{item.details.split('\n').filter(l => l.trim().startsWith('•')).length || 1}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action Buttons */}
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                            
                            {/* Rollback Button if eligible */}
                            {isEligibleForRollback && (
                              <button
                                onClick={() => {
                                  setRollbackTarget(item);
                                  setRollbackPin('');
                                  setRollbackPinError('');
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 hover:bg-[#FC9905] hover:text-white dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-[#FC9905] dark:hover:text-white border border-amber-200 dark:border-amber-800/40 transition-all flex items-center gap-1.5 shadow-sm"
                                title={isFr ? "Annuler cette modification et restaurer l'état précédent" : "Revert this modification"}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{isFr ? "Retour arrière" : "Rollback"}</span>
                              </button>
                            )}

                            {/* Badge if already reverted */}
                            {item.isReverted && (
                              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-500" />
                                {isFr ? "Annulée" : "Reverted"}
                              </span>
                            )}

                            {/* Info tooltip if older modification */}
                            {isOlderModification && (
                              <span 
                                className="text-[11px] font-medium px-2 py-1 rounded-lg text-gray-400 dark:text-gray-500 italic"
                                title={isFr ? "Seule la dernière modification de ce projet peut être annulée" : "Only the latest modification can be reverted"}
                              >
                                {isFr ? "Modif. antérieure" : "Older edit"}
                              </span>
                            )}

                            {/* Inspect Button */}
                            <button
                              onClick={() => setSelectedItem(item)}
                              className="p-1.5 text-gray-400 hover:text-[#FC9905] hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                              title={isFr ? "Voir le détail complet" : "View full details"}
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

        {/* Footer info banner */}
        {!isLoading && filteredHistory.length > 0 && (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500 dark:text-gray-400 px-2">
            <p>
              {isFr 
                ? `Affichage de ${filteredHistory.length} entrée(s) sur un total de ${totalCount}.`
                : `Showing ${filteredHistory.length} entry/entries out of ${totalCount} total.`}
            </p>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{isFr ? "Synchronisation en direct avec Firestore" : "Live Firestore Sync Active"}</span>
            </div>
          </div>
        )}

      </main>

      {/* DETAIL MODAL */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-lg overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FC9905] flex items-center justify-center">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      {isFr ? "Détails de l'opération" : "Operation Details"}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">ID: {selectedItem.id}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    {isFr ? "Collaborateur" : "User / Author"}
                  </label>
                  <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#110195] text-white text-xs font-bold flex items-center justify-center">
                      {selectedItem.nom.charAt(0)}
                    </div>
                    <span className="font-semibold text-gray-900 dark:text-white">{selectedItem.nom}</span>
                    <span className="ml-auto text-xs px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-md font-medium">
                      {isFr ? "PIN Valide" : "PIN Valid"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                      {isFr ? "Action" : "Action"}
                    </label>
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl flex items-center">
                      {getActionBadge(selectedItem.action, selectedItem.isReverted)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                      {isFr ? "Date & Heure" : "Date & Time"}
                    </label>
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl text-xs font-medium text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#FC9905]" />
                      {formatDate(selectedItem.date)}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    {isFr ? "Description détaillée & Modifications" : "Full Details & Changes"}
                  </label>
                  <div className="p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl max-h-72 overflow-y-auto">
                    <FormattedDetails details={selectedItem.details} isFr={isFr} />
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
                {/* Rollback button inside modal if eligible */}
                {selectedItem.projectId && 
                 latestModificationPerProject.get(selectedItem.projectId) === selectedItem.id && 
                 (selectedItem.action.includes('MODIF') || selectedItem.action.includes('UPDATE')) && 
                 !selectedItem.isReverted && 
                 selectedItem.previousState ? (
                  <button
                    onClick={() => {
                      setRollbackTarget(selectedItem);
                      setRollbackPin('');
                      setRollbackPinError('');
                    }}
                    className="px-4 py-2 bg-[#FC9905] text-white rounded-xl font-bold text-xs hover:bg-amber-600 transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {isFr ? "Annuler cette modification" : "Rollback this change"}
                  </button>
                ) : <div />}

                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-5 py-2 bg-[#110195] text-white rounded-xl font-medium text-sm hover:bg-blue-800 transition-colors"
                >
                  {isFr ? "Fermer" : "Close"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ROLLBACK CONFIRMATION & PIN SECURITY MODAL */}
      <AnimatePresence>
        {rollbackTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-md overflow-hidden"
            >
              <form onSubmit={handleExecuteRollback}>
                <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[#FC9905] flex items-center justify-center">
                      <RotateCcw className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        {isFr ? "Retour en arrière (Annulation)" : "Rollback to Previous State"}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {isFr ? "Restauration de la dernière modification" : "Reverting latest modification"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRollbackTarget(null);
                      setRollbackPin('');
                      setRollbackPinError('');
                    }}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/40 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-[#FC9905] shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">
                        {isFr ? "Attention : Restauration des données" : "Warning: Data Restoration"}
                      </p>
                      <p>
                        {isFr 
                          ? "Le projet sera immédiatement restauré à ses valeurs exactes d'avant cette modification. Cette annulation sera consignée dans l'historique."
                          : "The project will be restored to its exact values before this edit. This rollback will be logged in the audit trail."}
                      </p>
                    </div>
                  </div>

                  {/* Summary of target edit */}
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl space-y-1 text-xs">
                    <div className="flex justify-between text-gray-500 dark:text-gray-400">
                      <span>{isFr ? "Date de modification :" : "Edit Date:"}</span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">{formatDate(rollbackTarget.date)}</span>
                    </div>
                    <div className="flex justify-between text-gray-500 dark:text-gray-400">
                      <span>{isFr ? "Auteur de la modification :" : "Author:"}</span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">{rollbackTarget.nom}</span>
                    </div>
                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                        {isFr ? "Aperçu de la modification annulée :" : "Summary of edit to revert:"}
                      </span>
                      <p className="text-gray-600 dark:text-gray-400 line-clamp-2 italic">
                        {rollbackTarget.details.split('\n')[0]}
                      </p>
                    </div>
                  </div>

                  {/* PIN Input */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                      {isFr ? "Code PIN d'autorisation (6 chiffres)" : "Authorization PIN Code (6 digits)"}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="password"
                        maxLength={6}
                        required
                        value={rollbackPin}
                        onChange={(e) => {
                          setRollbackPin(e.target.value);
                          setRollbackPinError('');
                        }}
                        placeholder="••••••"
                        className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-xl text-center text-lg tracking-widest font-mono font-bold focus:ring-2 focus:ring-[#FC9905] outline-none transition-all"
                        autoFocus
                      />
                    </div>
                    {rollbackPinError && (
                      <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {rollbackPinError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRollbackTarget(null);
                      setRollbackPin('');
                      setRollbackPinError('');
                    }}
                    className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl text-sm font-medium transition-colors"
                  >
                    {isFr ? "Annuler" : "Cancel"}
                  </button>

                  <button
                    type="submit"
                    disabled={isRollingBack || !rollbackPin.trim()}
                    className="px-5 py-2.5 bg-[#FC9905] hover:bg-amber-600 disabled:opacity-50 text-white rounded-xl font-bold text-sm shadow-md transition-all flex items-center gap-2"
                  >
                    {isRollingBack ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isFr ? "Restauration..." : "Restoring..."}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        <span>{isFr ? "Confirmer la restauration" : "Confirm Rollback"}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
