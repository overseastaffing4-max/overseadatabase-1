// src/components/admin/settings/LinkExistingProjectModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Search, Building2, User, AlertTriangle, CheckCircle2,
  Loader2, Link2, Users, ChevronDown,
} from 'lucide-react';
import { projectService, Project } from '../../../services/projectService';
import { projectAgentsService } from '../../../services/projectAgentsService';
import { supabase } from '../../../lib/supabase';
import { UserInformation } from '../../../types/userInformation';

import { userInformationService } from '../../../services/userInformationService';
import EmployeeSelect from '../../EmployeeSelect';
import { 
  getCurrentActiveAgent, 
  hasActiveAgent, 
  getRoleForNewLink,
  extractReplacementList,
} from '../../../utils/projectStatus';

interface LinkExistingProjectModalProps {
  employeeId?: string;
  employeeName?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function LinkExistingProjectModal({
  employeeId,
  employeeName,
  onSuccess,
  onCancel,
}: LinkExistingProjectModalProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>(employeeId || '');
  const [selectedEmpName, setSelectedEmpName] = useState<string>(employeeName || '');
  const [employeesList, setEmployeesList] = useState<UserInformation[]>([]);
  const effectiveEmployeeId = employeeId || selectedEmpId;
  const effectiveEmployeeName = employeeName || selectedEmpName;

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedAgentName, setSelectedAgentName] = useState<string | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Charger la liste des projets et employés si besoin
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const all = await projectService.getAllProjects();
        setProjects(all);
        if (!employeeId) {
          const emps = await userInformationService.getAllUsers();
          const PRIORITY_STATUSES = ['active', 'selected', 'candidate'];
          const sorted = [...emps].sort((a, b) => {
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
          setEmployeesList(sorted);
        }
      } catch (err) {
        console.error('Error loading projects:', err);
        setError('Erreur lors du chargement des projets.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [employeeId]);

  // Fermer avec Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onCancel, saving]);

  // Filtrer les projets
  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const company = (p.companyName || (p as any).company_name || '').toLowerCase();
      const activeAgent = getCurrentActiveAgent(p);
      const agent = (activeAgent.name || p.agentName || (p as any).agent_name || '').toLowerCase();
      return company.includes(q) || agent.includes(q);
    });
  }, [projects, searchQuery]);

  // Sélectionner un projet + charger l'agent associé
  const handleSelectProject = async (project: Project) => {
    if (!effectiveEmployeeId) {
      setError("Veuillez d'abord sélectionner un employé ci-dessus.");
      return;
    }
    setSelectedProject(project);
    setSelectedAgentName(null);

    // ✅ Utiliser le helper pour détecter le VRAI agent actuel
    const activeAgent = getCurrentActiveAgent(project);

    if (activeAgent.name) {
      // Si c'est l'agent initial avec agent_id → on requête pour avoir first_name + last_name
      if (!activeAgent.isReplacement && activeAgent.id) {
        try {
          const { data } = await supabase
            .from('user_information')
            .select('first_name, last_name, preferred_name')
            .eq('id', activeAgent.id)
            .maybeSingle();
          if (data) {
            const fullName = `${data.first_name || ''} ${data.last_name || ''}`.trim() || data.preferred_name || '';
            if (fullName) setSelectedAgentName(fullName);
            else setSelectedAgentName(activeAgent.name);
          } else {
            setSelectedAgentName(activeAgent.name);
          }
        } catch (err) {
          console.warn('Error loading agent:', err);
          setSelectedAgentName(activeAgent.name);
        }
      } else {
        // Remplacement (texte uniquement) ou fallback → utiliser le nom direct
        setSelectedAgentName(activeAgent.name);
      }
    }
    setConfirmStep(true);
  };

  // Confirmer la liaison
  const handleConfirmLink = async () => {
    if (!selectedProject || !effectiveEmployeeId) return;
    setSaving(true);
    setError('');

    try {
      // ✅ Utiliser le helper pour déterminer le rôle
      const role = getRoleForNewLink(selectedProject);

      // 1. Insérer dans project_agents
      const { error: insertError } = await supabase
        .from('project_agents')
        .insert({
          project_id: selectedProject.id,
          user_information_id: effectiveEmployeeId,
          role,
        });

      if (insertError) {
        // Si contrainte unique violée → déjà lié
        if (insertError.code === '23505') {
          throw new Error('Cet employé est déjà lié à ce projet.');
        }
        throw insertError;
      }

      // 2. Si role='agent' → mettre à jour projects.agent_id + agent_name
      if (role === 'agent') {
        await supabase
          .from('projects')
          .update({
            agent_id: effectiveEmployeeId,
            agent_name: effectiveEmployeeName,
          })
          .eq('id', selectedProject.id);
      }

      // 3. Si role='replacement' → mettre à jour projects.replacement_names (JSON array)
      if (role === 'replacement') {
        const existingReps = extractReplacementList(selectedProject as any);
        const updatedReps = [...existingReps.filter((n) => n !== effectiveEmployeeName), effectiveEmployeeName];

        await supabase
          .from('projects')
          .update({
            replacement_names: JSON.stringify(updatedReps),
            is_replacement: 'Yes',
          })
          .eq('id', selectedProject.id);
      }

      // Synchronisation optionnelle user_projects pour rétrocompatibilité
      try {
        await supabase.from('user_projects').insert({
          user_information_id: effectiveEmployeeId,
          project_name: selectedProject.companyName || (selectedProject as any).company_name,
          company_name: selectedProject.companyName || (selectedProject as any).company_name,
          start_date: selectedProject.startDate || new Date().toISOString().split('T')[0],
          status: 'active',
        });
      } catch (upErr) {
        console.warn('user_projects sync non-blocking error:', upErr);
      }

      onSuccess();
    } catch (err: any) {
      console.error('Error linking project:', err);
      setError(err?.message || 'Erreur lors de la liaison.');
    } finally {
      setSaving(false);
    }
  };

  const hasAgent = selectedProject ? hasActiveAgent(selectedProject) : false;
  const currentAgentInfo = selectedProject ? getCurrentActiveAgent(selectedProject) : null;
  const agentRole = selectedProject ? getRoleForNewLink(selectedProject) : 'agent';

  return createPortal(
    <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-[#110195] to-[#1e149e] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Link2 className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {confirmStep ? 'Confirmer la liaison' : 'Lier à un projet existant'}
              </h3>
              <p className="text-[11px] text-white/80">
                Employé : {effectiveEmployeeName || 'À sélectionner ci-dessous'}
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={saving}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!confirmStep ? (
            <>
              {!employeeId && (
                <div className="mb-4 p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#110195] dark:text-[#FC9905] mb-1.5">
                    1. Sélectionner l'employé à lier <span className="text-red-500">*</span>
                  </label>
                  <EmployeeSelect
                    employees={employeesList}
                    value={selectedEmpId}
                    onChange={(empId, empName) => {
                      setSelectedEmpId(empId);
                      setSelectedEmpName(empName);
                      setError('');
                    }}
                    placeholder="Choisir l'employé à associer..."
                  />
                </div>
              )}
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher par entreprise ou agent..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#FC9905]"
                  />
                </div>
              </div>

              {/* Liste des projets */}
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-8 h-8 text-[#FC9905] animate-spin" />
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="py-12 text-center text-sm text-gray-500">
                  Aucun projet trouvé.
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {filteredProjects.map((project) => {
                    const activeAgent = getCurrentActiveAgent(project);
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => handleSelectProject(project)}
                        className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#FC9905] hover:bg-amber-50/40 dark:hover:bg-amber-950/20 transition-all cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-lg bg-[#110195]/10 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                              {project.companyName || (project as any).company_name || 'N/A'}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-gray-500 truncate">
                              {activeAgent.name || activeAgent.id ? (
                                <>
                                  <User className="w-3 h-3 shrink-0 text-[#FC9905]" />
                                  <span>
                                    Agent actuel : <strong className="text-gray-800 dark:text-gray-200">{activeAgent.name || 'Inconnu'}</strong>
                                    {activeAgent.isReplacement && (
                                      <span className="ml-1 text-[9px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded font-bold uppercase">
                                        remplaçant #{activeAgent.replacementIndex! + 1}
                                      </span>
                                    )}
                                  </span>
                                </>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  ✨ Aucun agent — vous serez l'agent principal
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <ChevronDown className="w-4 h-4 text-gray-400 -rotate-90 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* ===== Étape 2 : Confirmation ===== */
            <div className="space-y-4">
              {/* Projet sélectionné */}
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                <div className="text-[10px] font-bold uppercase text-gray-500 mb-1">Projet</div>
                <div className="text-sm font-bold text-gray-900 dark:text-white">
                  {selectedProject?.companyName || (selectedProject as any)?.company_name || 'N/A'}
                </div>
              </div>

              {/* Employé */}
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                <div className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 mb-1">
                  Employé à lier
                </div>
                <div className="text-sm font-bold text-gray-900 dark:text-white">
                  {effectiveEmployeeName}
                </div>
              </div>

              {/* Avertissement selon agent existant */}
              {hasAgent ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                        ⚠️ Ce projet a déjà un agent actif
                      </div>
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 leading-relaxed">
                        L'agent actuel est{' '}
                        <strong>{selectedAgentName || currentAgentInfo?.name || 'Inconnu'}</strong>
                        {currentAgentInfo?.isReplacement && (
                          <span className="ml-1 text-[10px] bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded font-bold uppercase">
                            remplaçant #{currentAgentInfo.replacementIndex! + 1}
                          </span>
                        )}
                        .
                        <br />
                        En confirmant, <strong>{effectiveEmployeeName}</strong> sera ajouté comme{' '}
                        <strong>REMPLAÇANT</strong> de ce projet.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        ✅ Ce projet n'a pas encore d'agent
                      </div>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 leading-relaxed">
                        En confirmant, <strong>{effectiveEmployeeName}</strong> deviendra l'<strong>AGENT PRINCIPAL</strong> de ce projet.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between gap-3">
          {confirmStep ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmStep(false)}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer disabled:opacity-50 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors"
              >
                ← Retour
              </button>
              <button
                type="button"
                onClick={handleConfirmLink}
                disabled={saving}
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-md ${
                  agentRole === 'replacement'
                    ? 'bg-[#FC9905] hover:bg-orange-600'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {agentRole === 'replacement' ? 'Ajouter comme remplaçant' : 'Devenir agent principal'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="ml-auto px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-bold cursor-pointer hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors"
            >
              Annuler
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
