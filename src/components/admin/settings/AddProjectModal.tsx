// src/components/admin/settings/AddProjectModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Briefcase,
  Plus,
  Link2,
  AlertTriangle,
  Loader2,
  Building2,
  User,
  UserCheck,
  Search,
  CheckCircle2,
  ArrowRight,
  Info,
} from 'lucide-react';
import { supabase } from '../../../services/supabase';
import { userInformationService } from '../../../services/userInformationService';
import { UserInformation } from '../../../types/userInformation';

type ModalStep = 'choose' | 'existing' | 'confirm-replacement';

export interface AddProjectModalProps {
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employeeId?: string | null;
  employeeName?: string;
  defaultEmployeeId?: string | null;
  onCreateNewProject?: (employeeId: string, employeeName: string) => void;
}

interface ExistingProject {
  id: string;
  company_name: string;
  client_account: string | null;
  agent_name: string | null;
  agent_id: string | null;
  employment_status: string | null;
  is_replacement: string | null;
  replacement_names: string[] | null;
}

export function AddProjectModal({
  isOpen = true,
  onClose,
  onSuccess,
  employeeId,
  employeeName,
  defaultEmployeeId,
  onCreateNewProject,
}: AddProjectModalProps) {
  const [step, setStep] = useState<ModalStep>('choose');

  // Selected employee handling (fallback if not provided in props)
  const [selectedEmpId, setSelectedEmpId] = useState<string>(employeeId || defaultEmployeeId || '');
  const [selectedEmpName, setSelectedEmpName] = useState<string>(employeeName || '');
  const [allEmployees, setAllEmployees] = useState<UserInformation[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');

  // Projets existants
  const [projects, setProjects] = useState<ExistingProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProject, setSelectedProject] = useState<ExistingProject | null>(null);

  // Confirmation mode
  const [confirmMode, setConfirmMode] = useState<'agent' | 'replacement' | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveEmployeeId = employeeId || defaultEmployeeId || selectedEmpId;
  const effectiveEmployeeName = employeeName || selectedEmpName;

  // Lock body scroll + Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose, loading]);

  // Load employees list if employeeId is not provided
  useEffect(() => {
    if (!isOpen) {
      setEmployeeSearchQuery('');
      return;
    }
    if (!employeeId && !defaultEmployeeId) {
      setLoadingEmployees(true);
      userInformationService
        .getAllUsers()
        .then((users) => {
          const PRIORITY_STATUSES = ['active', 'selected', 'candidate'];
          const sorted = [...users].sort((a, b) => {
            const aStatus = String(a.status || '').toLowerCase();
            const bStatus = String(b.status || '').toLowerCase();
            const aIsPriority = PRIORITY_STATUSES.includes(aStatus);
            const bIsPriority = PRIORITY_STATUSES.includes(bStatus);

            if (aIsPriority && !bIsPriority) return -1;
            if (!aIsPriority && bIsPriority) return 1;

            const nameA = `${a.first_name || ''} ${a.last_name || ''}`.trim().toLowerCase();
            const nameB = `${b.first_name || ''} ${b.last_name || ''}`.trim().toLowerCase();
            return nameA.localeCompare(nameB);
          });
          setAllEmployees(sorted);
          setSelectedEmpId((prevId) => {
            if (prevId) return prevId;
            if (sorted.length > 0) {
              const firstName = `${sorted[0].first_name || ''} ${sorted[0].last_name || ''}`.trim();
              setSelectedEmpName(firstName);
              return sorted[0].id;
            }
            return '';
          });
        })
        .catch((err) => console.warn('Error loading employees:', err))
        .finally(() => setLoadingEmployees(false));
    }
  }, [employeeId, defaultEmployeeId, isOpen]);

  // Charger les projets quand on entre dans l'étape "existing"
  useEffect(() => {
    if (step !== 'existing') return;
    const fetchProjects = async () => {
      setLoadingProjects(true);
      try {
        const { data, error: fetchErr } = await supabase
          .from('projects')
          .select('id, company_name, client_account, agent_name, agent_id, employment_status, is_replacement, replacement_names')
          .order('company_name', { ascending: true });

        if (fetchErr) throw fetchErr;

        const parsed: ExistingProject[] = (data || []).map((p: any) => ({
          ...p,
          replacement_names: (() => {
            try {
              const val = p.replacement_names;
              if (Array.isArray(val)) return val;
              if (typeof val === 'string') return JSON.parse(val);
              return [];
            } catch {
              return [];
            }
          })(),
        }));

        setProjects(parsed);
      } catch (err) {
        console.error('Error loading projects:', err);
        setError('Erreur lors du chargement des projets.');
      } finally {
        setLoadingProjects(false);
      }
    };
    fetchProjects();
  }, [step]);

  if (!isOpen) return null;

  // Filtrer les projets
  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.company_name || '').toLowerCase().includes(q) ||
      (p.client_account || '').toLowerCase().includes(q) ||
      (p.agent_name || '').toLowerCase().includes(q)
    );
  });

  // Filtrer les employés pour la barre de recherche agent
  const filteredEmployees = allEmployees.filter((emp) => {
    const q = employeeSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const searchable = `${emp.first_name || ''} ${emp.last_name || ''} ${emp.preferred_name || ''} ${emp.email || ''} ${emp.role || ''}`.toLowerCase();
    return searchable.includes(q);
  });

  // Sélectionner un projet existant
  const handleSelectProject = (proj: ExistingProject) => {
    setSelectedProject(proj);
    const hasAgent = Boolean(
      proj.agent_id ||
      (proj.agent_name && proj.agent_name.trim() !== '' && proj.agent_name.trim() !== 'N/A') ||
      (Array.isArray(proj.replacement_names) && proj.replacement_names.length > 0)
    );
    setConfirmMode(hasAgent ? 'replacement' : 'agent');
    setStep('confirm-replacement');
  };

  // Confirmer la liaison au projet existant
  const handleConfirmLink = async () => {
    if (!selectedProject || !effectiveEmployeeId) {
      setError('Veuillez sélectionner un employé et un projet.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const role = confirmMode === 'replacement' ? 'replacement' : 'agent';

      // 1. Insérer dans user_projects (ancienne table pour compatibilité)
      try {
        await supabase.from('user_projects').insert({
          user_information_id: effectiveEmployeeId,
          project_name: selectedProject.company_name,
          company_name: selectedProject.company_name,
          start_date: new Date().toISOString().split('T')[0],
          status: 'active',
        });
      } catch (upErr) {
        console.warn('Erreur insert user_projects (non-bloquant):', upErr);
      }

      // 2. Insérer dans project_agents
      const { error: paErr } = await supabase.from('project_agents').insert({
        project_id: selectedProject.id,
        user_information_id: effectiveEmployeeId,
        role: role,
      });

      if (paErr) {
        // Si déjà lié (contrainte unique 23505), ignorer
        if (paErr.code === '23505') {
          console.info('Lien déjà existant dans project_agents, ignoré');
        } else {
          throw paErr;
        }
      }

      // 3. Si remplacement ET le projet n'avait pas encore le nom du remplaçant
      if (confirmMode === 'replacement' && effectiveEmployeeName) {
        const currentReps = selectedProject.replacement_names || [];
        const newReps = [...new Set([...currentReps, effectiveEmployeeName])];

        await supabase
          .from('projects')
          .update({
            is_replacement: 'Yes',
            replacement_names: JSON.stringify(newReps),
          })
          .eq('id', selectedProject.id);
      }

      // 4. Si agent principal et que le projet n'avait pas d'agent_id
      if (confirmMode === 'agent' && effectiveEmployeeId) {
        await supabase
          .from('projects')
          .update({
            agent_id: effectiveEmployeeId,
            agent_name: effectiveEmployeeName || selectedProject.agent_name,
          })
          .eq('id', selectedProject.id);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Erreur liaison projet:', err);
      setError(err?.message || 'Erreur lors de la liaison.');
    } finally {
      setLoading(false);
    }
  };

  // Ouvrir le modal de création de projet
  const handleCreateNew = () => {
    if (onCreateNewProject && effectiveEmployeeId) {
      onCreateNewProject(effectiveEmployeeId, effectiveEmployeeName || '');
    }

    // Dispatcher CustomEvent pour les composants parents avec listener global
    window.dispatchEvent(
      new CustomEvent('open-project-form-modal', {
        detail: {
          employeeId: effectiveEmployeeId,
          employeeName: effectiveEmployeeName,
        },
      })
    );

    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={() => !loading && onClose()}
      />

      <div
        className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        {/* HEADER */}
        <div className="flex justify-between items-center p-5 sm:p-6 pb-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#110195]/10 dark:bg-[#110195]/30 flex items-center justify-center text-[#110195] dark:text-[#FC9905]">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white">
                {step === 'choose' && 'Ajouter un projet'}
                {step === 'existing' && 'Lier à un projet existant'}
                {step === 'confirm-replacement' && 'Confirmer la liaison'}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {step === 'choose' && `Pour ${effectiveEmployeeName || 'un employé'}`}
                {step === 'existing' && 'Sélectionnez le projet à lier'}
                {step === 'confirm-replacement' &&
                  `Rôle : ${confirmMode === 'replacement' ? 'Remplaçant' : 'Agent principal'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* ============ ÉTAPE 1 : CHOIX ============ */}
          {step === 'choose' && (
            <div className="space-y-4">
              {/* If no employee was passed, allow searching and selecting which employee this is for */}
              {!employeeId && !defaultEmployeeId && (
                <div className="p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                      Sélectionner l'agent concerné
                    </label>
                    {selectedEmpName && (
                      <span className="text-[11px] font-bold text-[#110195] dark:text-[#FC9905] bg-white dark:bg-gray-900 px-2.5 py-0.5 rounded-full border border-gray-200 dark:border-gray-700 truncate max-w-[220px]">
                        {selectedEmpName}
                      </span>
                    )}
                  </div>

                  {/* Barre de recherche agent */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={employeeSearchQuery}
                      onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                      placeholder="Rechercher un agent par nom..."
                      className="w-full h-10 pl-9 pr-8 border rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#FC9905]"
                    />
                    {employeeSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setEmployeeSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                        title="Effacer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Liste filtrée des agents */}
                  {loadingEmployees ? (
                    <div className="py-4 flex justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#FC9905]" />
                    </div>
                  ) : filteredEmployees.length === 0 ? (
                    <div className="py-4 text-center text-xs text-gray-400">
                      Aucun agent trouvé pour « {employeeSearchQuery} »
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
                      {filteredEmployees.map((emp) => {
                        const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || emp.preferred_name || 'Sans nom';
                        const isSelected = emp.id === selectedEmpId;
                        return (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => {
                              setSelectedEmpId(emp.id);
                              setSelectedEmpName(fullName);
                            }}
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#110195]/10 dark:bg-[#FC9905]/15 text-[#110195] dark:text-[#FC9905] font-bold'
                                : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate">
                                {fullName}
                              </div>
                              <div className="text-[10px] text-gray-400 truncate">
                                {emp.role || 'Staff'}{emp.status ? ` • ${emp.status}` : ''}
                              </div>
                            </div>
                            {isSelected && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#FC9905]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option A : Lier à un projet existant */}
                <button
                  type="button"
                  onClick={() => setStep('existing')}
                  className="p-5 rounded-2xl border-2 border-gray-200 dark:border-gray-700 hover:border-[#110195] dark:hover:border-[#FC9905] bg-white dark:bg-gray-900 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-all text-left group cursor-pointer shadow-xs hover:shadow-md"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#110195] text-white flex items-center justify-center mb-3 shadow-sm group-hover:scale-105 transition-transform">
                    <Link2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                    Lier à un projet existant
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3">
                    Choisissez un projet existant dans la liste. Si le projet a déjà un agent, cette personne sera ajoutée
                    comme remplaçant.
                  </p>
                  <div className="flex items-center gap-1 text-xs font-bold text-[#110195] dark:text-[#FC9905]">
                    <span>Sélectionner un projet</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>

                {/* Option B : Créer un nouveau projet */}
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="p-5 rounded-2xl border-2 border-gray-200 dark:border-gray-700 hover:border-[#FC9905] bg-white dark:bg-gray-900 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-all text-left group cursor-pointer shadow-xs hover:shadow-md"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#FC9905] text-white flex items-center justify-center mb-3 shadow-sm group-hover:scale-105 transition-transform">
                    <Plus className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                    Créer un nouveau projet
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3">
                    Créez un nouveau projet complet avec toutes les informations (compagnie, horaires, équipement, etc.).
                    L'employé sera automatiquement ajouté comme agent principal.
                  </p>
                  <div className="flex items-center gap-1 text-xs font-bold text-[#FC9905]">
                    <span>Créer un projet</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ============ ÉTAPE 2 : LISTE PROJETS ============ */}
          {step === 'existing' && (
            <div className="space-y-3">
              {/* Bandeau info */}
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                <span>
                  Si le projet sélectionné a déjà un agent principal, <strong>{effectiveEmployeeName || 'cet employé'}</strong> sera
                  automatiquement ajouté comme <strong>remplaçant</strong>.
                </span>
              </div>

              {/* Barre de recherche */}
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un projet (compagnie, username, agent)..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                />
              </div>

              {/* Liste des projets */}
              {loadingProjects ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="py-12 text-center text-gray-400">
                  <Briefcase className="w-10 h-10 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm">Aucun projet trouvé</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                  {filteredProjects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => handleSelectProject(proj)}
                      className="w-full p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#110195] dark:hover:border-[#FC9905] hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-all text-left group cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h4 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#110195] dark:group-hover:text-[#FC9905] transition-colors">
                              {proj.company_name || 'Sans nom'}
                            </h4>
                            {proj.employment_status && (
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                  proj.employment_status === 'Active'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : proj.employment_status === 'Upcoming'
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                                }`}
                              >
                                {proj.employment_status}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                            {proj.client_account && (
                              <span className="flex items-center gap-1 font-mono text-[11px]">
                                <User className="w-3 h-3 text-gray-400" />
                                {proj.client_account}
                              </span>
                            )}
                            {proj.agent_name && (
                              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                <UserCheck className="w-3 h-3" />
                                Agent: {proj.agent_name}
                              </span>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-[#110195] dark:group-hover:text-[#FC9905] group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Bouton retour */}
              <button
                type="button"
                onClick={() => {
                  setStep('choose');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors cursor-pointer pt-1"
              >
                ← Retour aux options
              </button>
            </div>
          )}

          {/* ============ ÉTAPE 3 : CONFIRMATION ============ */}
          {step === 'confirm-replacement' && selectedProject && (
            <div className="space-y-4">
              {/* Warning si le projet a déjà un agent */}
              {confirmMode === 'replacement' && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-1">
                        ⚠️ Ce projet a déjà un agent principal
                      </h4>
                      <p className="text-xs text-amber-700 dark:text-amber-200 leading-relaxed">
                        Le projet <strong>{selectedProject.company_name}</strong> est actuellement assigné à{' '}
                        <strong>{selectedProject.agent_name || 'un autre agent'}</strong>.
                        <br />
                        <br />
                        En confirmant, <strong>{effectiveEmployeeName || 'cet employé'}</strong> sera ajouté comme{' '}
                        <strong>remplaçant</strong> (role: replacement) dans la table <code>project_agents</code>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Confirmation standard (agent principal) */}
              {confirmMode === 'agent' && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                        Prêt à lier comme agent principal
                      </h4>
                      <p className="text-xs text-emerald-700 dark:text-emerald-200">
                        <strong>{effectiveEmployeeName || 'Cet employé'}</strong> sera assigné comme agent principal du projet{' '}
                        <strong>{selectedProject.company_name}</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Récapitulatif employé + projet */}
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Employé</span>
                  <span className="font-bold text-gray-900 dark:text-white">{effectiveEmployeeName || 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Projet</span>
                  <span className="font-bold text-gray-900 dark:text-white">{selectedProject.company_name}</span>
                </div>
                {selectedProject.client_account && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500">Compte Client</span>
                    <span className="font-mono text-gray-700 dark:text-gray-300">{selectedProject.client_account}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-200 dark:border-gray-700">
                  <span className="text-gray-500">Rôle assigné</span>
                  <span
                    className={`font-bold ${
                      confirmMode === 'replacement'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {confirmMode === 'replacement' ? 'Remplaçant (Replacement)' : 'Agent principal'}
                  </span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Bouton retour */}
              <button
                type="button"
                onClick={() => {
                  setStep('existing');
                  setSelectedProject(null);
                  setConfirmMode(null);
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors cursor-pointer"
              >
                ← Choisir un autre projet
              </button>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="p-5 sm:p-6 pt-3.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/60 flex gap-3 shrink-0">
          {step === 'choose' && (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
            >
              Annuler
            </button>
          )}

          {step === 'confirm-replacement' && selectedProject && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep('existing');
                  setSelectedProject(null);
                  setConfirmMode(null);
                }}
                disabled={loading}
                className="flex-1 py-3 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                Retour
              </button>
              <button
                type="button"
                onClick={handleConfirmLink}
                disabled={loading}
                className={`flex-1 py-3 rounded-xl font-bold text-white transition-colors shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                  confirmMode === 'replacement'
                    ? 'bg-[#FC9905] hover:bg-orange-600'
                    : 'bg-[#110195] hover:bg-blue-900'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enregistrement...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmer la liaison</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default AddProjectModal;
