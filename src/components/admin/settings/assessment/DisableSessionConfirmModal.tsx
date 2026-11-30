// src/components/admin/settings/assessment/DisableSessionConfirmModal.tsx
import React from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, Ban, RotateCcw, Trash2 } from 'lucide-react';
import { AssessmentSessionWithEmployee } from '../../../../types/assessment';

interface Props {
  session: AssessmentSessionWithEmployee;
  isFr: boolean;
  mode: 'disable' | 'restart' | 'delete';
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DisableSessionConfirmModal({ session, isFr, mode, loading, onClose, onConfirm }: Props) {
  const empName = session.employee
    ? `${session.employee.first_name || ''} ${session.employee.last_name || ''}`.trim()
    : 'N/A';

  const config = {
    disable: {
      icon: Ban,
      color: 'bg-rose-100 text-rose-600',
      btnColor: 'bg-rose-600 hover:bg-rose-700',
      title: isFr ? 'Désactiver le lien ?' : 'Disable link?',
      message: isFr
        ? `Le lien d'évaluation de ${empName} sera désactivé. Le candidat ne pourra plus y accéder.`
        : `${empName}'s assessment link will be disabled. The candidate will not be able to access it anymore.`,
      confirmLabel: isFr ? 'Désactiver' : 'Disable',
    },
    restart: {
      icon: RotateCcw,
      color: 'bg-amber-100 text-amber-600',
      btnColor: 'bg-amber-600 hover:bg-amber-700',
      title: isFr ? 'Recommencer la session ?' : 'Restart session?',
      message: isFr
        ? `La session de ${empName} sera réinitialisée avec de nouvelles questions. Le score actuel sera archivé.`
        : `${empName}'s session will be reset with new questions. Current score will be archived.`,
      confirmLabel: isFr ? 'Recommencer' : 'Restart',
    },
    delete: {
      icon: Trash2,
      color: 'bg-rose-100 text-rose-600',
      btnColor: 'bg-rose-600 hover:bg-rose-700',
      title: isFr ? 'Supprimer la session ?' : 'Delete session?',
      message: isFr
        ? `La session de ${empName} sera SUPPRIMÉE définitivement. Cette action est irréversible.`
        : `${empName}'s session will be PERMANENTLY DELETED. This action cannot be undone.`,
      confirmLabel: isFr ? 'Supprimer' : 'Delete',
    },
  }[mode];

  const Icon = config.icon;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start gap-3">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${config.color}`}>
            <Icon className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {config.title}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">
              {config.message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            {isFr ? 'Annuler' : 'Cancel'}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 ${config.btnColor}`}
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-4 h-4" />}
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
