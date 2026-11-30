import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from './firebase';
import { Loader2, Eye, X, History, Calendar, UserCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

function FormattedDiffView({ details }: { details: string }) {
  if (!details) return <span className="text-gray-400 italic">Aucun détail</span>;

  const lines = details.split('\n');

  return (
    <div className="space-y-2.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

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
                  Modifié
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 line-through border border-rose-200 dark:border-rose-800/40">
                  {oldVal || 'Non spécifié'}
                </span>
                <span className="text-gray-400 font-bold text-sm">➔</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800/40">
                  {newVal || 'Non spécifié'}
                </span>
              </div>
            </div>
          );
        }

        if (trimmed.startsWith('•')) {
          return (
            <div key={idx} className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-2 pl-1 bg-gray-50 dark:bg-gray-800/40 p-2 rounded-lg">
              <span className="text-[#FC9905] font-bold shrink-0">•</span>
              <span className="font-medium">{trimmed.substring(1).trim()}</span>
            </div>
          );
        }

        return (
          <div key={idx} className="font-bold text-sm text-gray-900 dark:text-white pb-1 border-b border-gray-100 dark:border-gray-800">
            {trimmed}
          </div>
        );
      })}
    </div>
  );
}

export default function AdminHistory() {
  const [history, setHistory] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  useEffect(() => {
    fetchHistory();
  }, []);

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

  const fetchHistory = async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, 'history'), orderBy('date', 'desc'), limit(100));
      const snap = await getDocs(q);
      setHistory(snap.docs.map(d => {
        const data = d.data();
        return {
          ...data,
          id: d.id,
          date: ensureStringDate(data.date || data.timestamp)
        };
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between items-start">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Historique des modifications</h2>
        <p className="text-gray-500 dark:text-gray-400">Consultez les 100 dernières actions effectuées sur les projets et le détail précis de chaque modification.</p>
      </div>

      {isLoading ? (
        <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" /></div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
              <tr>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Utilisateur</th>
                <th className="px-6 py-3 font-medium">Action</th>
                <th className="px-6 py-3 font-medium">Détails des modifications</th>
                <th className="px-6 py-3 font-medium text-right">Inspecter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {history.map(h => (
                <tr 
                  key={h.id} 
                  onClick={() => setSelectedItem(h)}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors"
                >
                  <td className="px-6 py-4 whitespace-nowrap text-gray-700 dark:text-gray-300">
                    {new Date(h.date).toLocaleString('fr-FR')}
                  </td>
                  <td className="px-6 py-4 font-semibold text-gray-900 dark:text-white">
                    {h.nom}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                      h.action === 'AJOUTER NOUVEL LIGNE' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' :
                      h.action === 'EFFACER NOUVEL LIGNE' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400' :
                      'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {h.action}
                    </span>
                  </td>
                  <td className="px-6 py-4 max-w-sm">
                    <div className="text-gray-600 dark:text-gray-300 font-medium flex items-center gap-2" title={h.details}>
                      <span className="truncate">{h.details ? h.details.split('\n')[0] : '—'}</span>
                      {h.details && h.details.includes('\n') && (
                        <span className="shrink-0 text-[10px] font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                          +{h.details.split('\n').filter((l: string) => l.trim().startsWith('•')).length || 1}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItem(h);
                      }}
                      className="p-1.5 text-gray-400 hover:text-[#FC9905] hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      title="Voir les modifications complètes"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">Aucun historique disponible.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-lg overflow-hidden"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#FC9905] flex items-center justify-center">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      Détails de la modification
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

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Auteur
                    </label>
                    <span className="font-semibold text-gray-900 dark:text-white text-sm">
                      {selectedItem.nom}
                    </span>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Action
                    </label>
                    <span className="font-semibold text-sm text-blue-600 dark:text-blue-400">
                      {selectedItem.action}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Date & Heure
                  </label>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl text-xs font-medium text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#FC9905]" />
                    {new Date(selectedItem.date).toLocaleString('fr-FR')}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Détail des modifications (Avant ➔ Après)
                  </label>
                  <div className="p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl max-h-72 overflow-y-auto">
                    <FormattedDiffView details={selectedItem.details} />
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="px-5 py-2 bg-[#110195] text-white rounded-xl font-medium text-sm hover:bg-blue-800 transition-colors"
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
