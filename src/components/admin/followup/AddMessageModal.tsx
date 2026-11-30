// src/components/admin/followup/AddMessageModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageSquare, Loader2, AlertCircle, Calendar } from 'lucide-react';
import { followupService } from '../../../services/followupService';

interface AddMessageModalProps {
  followupId: string;
  organizationName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddMessageModal({ followupId, organizationName, onClose, onSuccess }: AddMessageModalProps) {
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'received' | 'sent'>('received');
  const [messageDate, setMessageDate] = useState(new Date().toISOString().split('T')[0]);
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
    if (!message.trim()) {
      setError('Le contenu du message est requis.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await followupService.createMessage({
        followup_id: followupId,
        message: message.trim(),
        message_type: messageType,
        message_date: messageDate,
      });
      onSuccess();
    } catch (err: any) {
      console.error(err);
      setError('Erreur lors de l’enregistrement du message.');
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
            <h2 className="text-lg font-bold text-[#110195] dark:text-white">Nouveau Message</h2>
            <p className="text-xs text-gray-500">{organizationName}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Type de message</label>
            <select
              value={messageType}
              onChange={(e: any) => setMessageType(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
            >
              <option value="received">Reçu (Received)</option>
              <option value="sent">Envoyé (Sent)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Date</label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="date"
                value={messageDate}
                onChange={(e) => setMessageDate(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Message *</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              rows={4}
              placeholder="Contenu de la conversation..."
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
              className="flex items-center gap-2 px-6 py-3 bg-[#FC9905] text-white font-bold rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Ajouter
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default AddMessageModal;
