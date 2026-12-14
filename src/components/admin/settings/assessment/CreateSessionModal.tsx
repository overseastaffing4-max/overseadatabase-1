// src/components/admin/settings/assessment/CreateSessionModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, CheckCircle2, AlertCircle, Loader2, ClipboardCheck } from 'lucide-react';
import { userInformationService } from '../../../../services/userInformationService';
import { assessmentService, normalizeString } from '../../../../services/assessmentService';
import { UserInformation } from '../../../../types/userInformation';

interface Props {
  isFr: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateSessionModal({ isFr, onClose, onSuccess }: Props) {
  const [employees, setEmployees] = useState<UserInformation[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoadingEmployees(true);
      try {
        const users = await userInformationService.getAllUsers();
        const PRIORITY = ['candidate', 'selected', 'active'];
        const sorted = [...users].sort((a, b) => {
          const aStatus = String(a.status || '').toLowerCase();
          const bStatus = String(b.status || '').toLowerCase();
          const aP = PRIORITY.includes(aStatus);
          const bP = PRIORITY.includes(bStatus);
          if (aP && !bP) return -1;
          if (!aP && bP) return 1;
          const nameA = `${a.first_name || ''} ${a.last_name || ''}`.toLowerCase();
          const nameB = `${b.first_name || ''} ${b.last_name || ''}`.toLowerCase();
          return nameA.localeCompare(nameB);
        });
        setEmployees(sorted);
      } catch (err: any) {
        setError(err?.message || 'Erreur de chargement');
      } finally {
        setLoadingEmployees(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
    };
  }, [onClose, creating]);

  const filtered = useMemo(() => {
    const q = normalizeString(searchQuery);
    if (!q) return employees;
    return employees.filter(e =>
      normalizeString(e.first_name).includes(q) ||
      normalizeString(e.last_name).includes(q) ||
      normalizeString(e.email).includes(q)
    );
  }, [employees, searchQuery]);

  const handleCreate = async () => {
    if (!selectedId) {
      setError(isFr ? 'Veuillez sélectionner un employé.' : 'Please select an employee.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      await assessmentService.createSession({ employeeId: selectedId });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Erreur');
    } finally {
      setCreating(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-[#110195] to-[#1e149e] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {isFr ? 'Nouvelle Session' : 'New Session'}
              </h3>
              <p className="text-[11px] text-white/80">
                {isFr ? 'Choisir un candidat' : 'Select a candidate'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={creating}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200">
            {isFr
              ? '20 questions de Grammar (10 MCQ + 10 Fill), 20 de Reading, 8 phrases de Typing. Durée totale : 30 min.'
              : '20 Grammar questions (10 MCQ + 10 Fill), 20 Reading, 8 Typing phrases. Total duration: 30 min.'}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? 'Rechercher un employé...' : 'Search employee...'}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#FC9905]"
            />
          </div>

          {/* List */}
          {loadingEmployees ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#FC9905]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-500">
              {isFr ? 'Aucun employé trouvé' : 'No employees found'}
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-1.5 border border-gray-200 dark:border-gray-700 rounded-xl p-2">
              {filtered.map((emp) => {
                const full = `${emp.first_name || ''} ${emp.last_name || ''}`.trim();
                const isSelected = emp.id === selectedId;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setSelectedId(emp.id)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FC9905]/10 border-2 border-[#FC9905]'
                        : 'border-2 border-transparent hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-[#110195] text-white flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                      {emp.photo_url ? (
                        <img src={emp.photo_url} alt={full} className="w-full h-full object-cover" />
                      ) : (
                        <span>{full.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-gray-900 dark:text-white truncate">{full}</div>
                      <div className="text-[10px] text-gray-500 truncate">{emp.email} • {emp.status}</div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#FC9905] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            disabled={creating}
            className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer hover:bg-gray-200 disabled:opacity-50"
          >
            {isFr ? 'Annuler' : 'Cancel'}
          </button>
          <button
            onClick={handleCreate}
            disabled={creating || !selectedId}
            className="px-5 py-2 rounded-xl bg-[#FC9905] hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {isFr ? 'Créer la session' : 'Create session'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
