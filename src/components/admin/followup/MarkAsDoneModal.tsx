// src/components/admin/followup/MarkAsDoneModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle2, Loader2, AlertCircle, Star } from 'lucide-react';
import { followupService, AlertItem } from '../../../services/followupService';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../hooks/useLanguageSync';

interface MarkAsDoneModalProps {
  item: AlertItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function MarkAsDoneModal({ item, onClose, onSuccess }: MarkAsDoneModalProps) {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [comment, setComment] = useState('');
  const [score, setScore] = useState<string>('8');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const parsedScore = score !== '' ? parseFloat(score) : null;
      await followupService.markAsDone(
        item.type,
        item.id,
        comment.trim() || 'Completed on ' + new Date().toLocaleDateString(),
        parsedScore
      );
      onSuccess();
    } catch (err: any) {
      console.error(err);
      setError('Erreur lors de la mise à jour.');
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 overflow-hidden">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose} />

      <div
        className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-white dark:bg-[#111827] border-b border-[#110195]/15 dark:border-gray-800">
          <div className="relative">
            <img
              src="/header.png"
              alt="Header Banner"
              draggable={false}
              className="block w-full h-[85px] object-contain bg-white dark:bg-[#111827]"
            />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-[#110195] hover:bg-[#110195] hover:text-white transition-all shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="px-6 py-3 bg-[#110195]/[0.04] dark:bg-gray-800/40 border-t border-[#FC9905]/20">
            <h2 className="text-lg font-bold text-[#110195] dark:text-white">Marquer comme fait ({item.type})</h2>
            <p className="text-xs text-gray-500">{item.organization_name} • {item.person_name}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Score (/10)</label>
            <div className="relative">
              <Star className="absolute left-3.5 top-3.5 w-4 h-4 text-[#FC9905]" />
              <input
                type="number"
                min="0"
                max="10"
                step="0.5"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Commentaire / Bilan</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Résumé de l'évaluation ou de l'entretien..."
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <CheckCircle2 className="w-4 h-4" />
              Confirmer
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default MarkAsDoneModal;
