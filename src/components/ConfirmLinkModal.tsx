import React from 'react';
import { createPortal } from 'react-dom';
import { User, Check, X, AlertCircle, Link2, UserPlus } from 'lucide-react';
import { getCurrentActiveAgent } from '../utils/projectStatus';
import type { Project } from '../services/projectService';

interface ConfirmLinkModalProps {
  type: 'agent' | 'replacement';
  employeeName: string;
  projectCompanyName: string;       // nom du projet (pour contexte)
  project?: Project | null;          // ✅ NOUVEAU (pour connaître l'état réel du projet)
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmLinkModal({
  type,
  employeeName,
  projectCompanyName,
  project = null,
  onConfirm,
  onCancel,
}: ConfirmLinkModalProps) {
  // ✅ Récupérer le vrai agent actuel du projet
  const currentAgent = project ? getCurrentActiveAgent(project) : null;
  const hasExistingAgent = Boolean(currentAgent?.name || currentAgent?.id);

  // Logique adaptée selon le contexte
  const isChangingAgent = type === 'agent' && hasExistingAgent && !currentAgent?.isReplacement;
  const isAddingReplacement = type === 'replacement' || (type === 'agent' && currentAgent?.isReplacement);

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-5 animate-in zoom-in-95 duration-150 text-left">
        {/* Header */}
        <div className="flex items-start gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            type === 'agent' 
              ? 'bg-[#110195]/10 text-[#110195]' 
              : 'bg-amber-100 text-amber-600'
          }`}>
            {type === 'agent' ? <User className="w-6 h-6" /> : <UserPlus className="w-6 h-6" />}
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Confirmer la liaison
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {type === 'agent' 
                ? "Lier ce projet à cet agent principal" 
                : "Ajouter cet employé comme remplaçant"}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
              <Link2 className="w-3.5 h-3.5" />
              Employé à lier
            </div>
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {employeeName}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              <AlertCircle className="w-3.5 h-3.5" />
              Projet
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {projectCompanyName || '(Nom du projet à définir)'}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
            {isChangingAgent ? (
              <p className="font-medium leading-relaxed">
                ⚠️ Ce projet a déjà un agent : <strong>{currentAgent?.name}</strong>.
                <br />
                En confirmant, <strong>{employeeName}</strong> deviendra le NOUVEL agent principal 
                (l'ancien sera remplacé).
              </p>
            ) : isAddingReplacement ? (
              <p className="font-medium leading-relaxed">
                ⚠️ Ce projet a déjà un agent actif : <strong>{currentAgent?.name}</strong>
                {currentAgent?.isReplacement && (
                  <span className="ml-1 text-[10px] bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded font-bold uppercase">
                    remplaçant #{currentAgent.replacementIndex! + 1}
                  </span>
                )}.
                <br />
                En confirmant, <strong>{employeeName}</strong> sera ajouté comme REMPLAÇANT.
              </p>
            ) : (
              <p className="font-medium leading-relaxed">
                ✅ Ce projet n'a pas encore d'agent actif.
                <br />
                En confirmant, <strong>{employeeName}</strong> deviendra l'AGENT PRINCIPAL du projet.
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            <X className="w-3.5 h-3.5 inline mr-1" />
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors shadow-sm ${
              type === 'agent'
                ? 'bg-[#110195] hover:bg-blue-800'
                : 'bg-[#FC9905] hover:bg-orange-600'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            Confirmer la liaison
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
