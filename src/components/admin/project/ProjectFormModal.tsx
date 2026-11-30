// src/components/admin/project/ProjectFormModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  Loader2,
  Building2,
  User,
  Clock,
  Calendar,
  Globe,
  Sun,
  Laptop,
  GraduationCap,
  Users,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';
import { Project, projectService } from '../../../services/projectService';
import { projectAgentsService } from '../../../services/projectAgentsService';
import { userInformationService } from '../../../services/userInformationService';
import { UserInformation } from '../../../types/userInformation';
import EmployeeSelect from '../../EmployeeSelect';
import ConfirmLinkModal from '../../ConfirmLinkModal';
import EmployeeCreateAuthModal from '../../EmployeeCreateAuthModal';
import EmployeeFormModal from '../EmployeeFormModal';
import { supabase } from '../../../services/supabase';
import {
  computeProjectDiff,
  formatProjectCreationDetails,
  logHistoryEntry,
} from '../../../utils/historyHelper';
import { extractReplacementList, getScheduleType } from '../../../utils/projectStatus';

export interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (created?: Project) => void;
  editingProject?: Project | null;
  defaultEmployeeId?: string; // ← pour pré-remplir l'agent
  initialEmployeeId?: string;
  initialAgentName?: string;
  verifiedUser?: any; // ← pour vérifier les rôles / historique
  currentUser?: any;
  isFr?: boolean;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LANGUAGE_OPTIONS = ['English', 'French', 'Spanish', 'Creole'];

export function ProjectFormModal({
  isOpen,
  onClose,
  onSuccess,
  editingProject,
  defaultEmployeeId,
  initialEmployeeId,
  initialAgentName,
  verifiedUser,
  currentUser,
  isFr = false,
}: ProjectFormModalProps) {
  const effectiveUser = verifiedUser || currentUser;
  const [allEmployees, setAllEmployees] = useState<UserInformation[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  // Agent & Replacement IDs
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [selectedReplacementIds, setSelectedReplacementIds] = useState<string[]>(['']);

  // Link Confirmation Modal
  const [confirmLinkModal, setConfirmLinkModal] = useState<{
    type: 'agent' | 'replacement';
    replacementIndex?: number;
    employeeId: string;
    employeeName: string;
  } | null>(null);

  // New Employee Creation Flow (auth -> create -> confirm)
  const [creatingEmployee, setCreatingEmployee] = useState<{
    targetType: 'agent' | 'replacement';
    replacementIndex?: number;
    authUser?: any;
    newEmployee?: UserInformation;
    step: 'auth' | 'create' | 'confirm';
  } | null>(null);

  const [formData, setFormData] = useState<Partial<Project>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [equipmentStatusOpen, setEquipmentStatusOpen] = useState(false);

  // Load employees list
  const loadEmployees = async () => {
    setLoadingEmployees(true);
    try {
      const users = await userInformationService.getAllUsers();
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
      return sorted;
    } catch (err) {
      console.error('Error loading employees in ProjectFormModal:', err);
      return [];
    } finally {
      setLoadingEmployees(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadEmployees();
    }
  }, [isOpen]);

  // If defaultEmployeeId is provided without an agentName, look up in Supabase directly
  useEffect(() => {
    const empId = defaultEmployeeId || initialEmployeeId;
    if (isOpen && empId && !formData.agentName) {
      setSelectedAgentId(empId);
      const fetchEmp = async () => {
        try {
          const { data } = await supabase
            .from('user_information')
            .select('first_name, last_name, preferred_name')
            .eq('id', empId)
            .maybeSingle();
          if (data) {
            const name = `${data.first_name || ''} ${data.last_name || ''}`.trim() || data.preferred_name || '';
            setFormData((prev) => ({
              ...prev,
              agentName: name,
              agentId: empId,
              agent_id: empId,
            }));
          }
        } catch (err) {
          console.warn('Error fetching default employee:', err);
        }
      };
      fetchEmp();
    }
  }, [isOpen, defaultEmployeeId, initialEmployeeId]);

  // Initialize Form Data
  useEffect(() => {
    if (!isOpen) return;

    if (editingProject) {
      const reps = extractReplacementList(editingProject);
      const schedType = getScheduleType(editingProject);
      setFormData({
        ...editingProject,
        employmentStatus: editingProject.employmentStatus === 'Completed' ? 'Inactive' : (editingProject.employmentStatus || 'Active'),
        scheduleType: schedType,
        replacementNames: reps.length > 0 ? reps : [''],
      });

      const initialAgent = editingProject.agentId || editingProject.agent_id || '';
      setSelectedAgentId(initialAgent);

      // Load existing project agents for replacements
      const loadLinks = async () => {
        try {
          const links = await projectAgentsService.getProjectLinks(editingProject.id);
          const repLinks = links.filter((l) => l.role === 'replacement');
          if (repLinks.length > 0) {
            setSelectedReplacementIds(repLinks.map((l) => l.user_information_id));
          } else {
            setSelectedReplacementIds(reps.length > 0 ? reps.map(() => '') : ['']);
          }
        } catch {
          setSelectedReplacementIds(reps.length > 0 ? reps.map(() => '') : ['']);
        }
      };
      loadLinks();
    } else {
      // Default new project
      const targetEmpId = defaultEmployeeId || initialEmployeeId || '';
      let targetAgentName = initialAgentName || '';

      if (targetEmpId && !targetAgentName && allEmployees.length > 0) {
        const match = allEmployees.find((e) => e.id === targetEmpId);
        if (match) {
          targetAgentName = `${match.first_name || ''} ${match.last_name || ''}`.trim() || match.preferred_name || '';
        }
      }

      setFormData({
        companyName: '',
        clientAccount: '',
        agentName: targetAgentName,
        agentId: targetEmpId,
        scheduleType: 'Production',
        productionSchedule: '',
        trainingSchedule: '',
        workSchedule: '',
        dayOff: [],
        weeklyHours: '40 Hours',
        employmentType: 'Full-time',
        employmentStatus: 'Active',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        trainingDuration: '1 Week',
        isReplacement: 'No',
        replacementName: '',
        remplacantName: '',
        replacementNames: [''],
        languages: [],
        shiftType: 'Day Shift',
        comments: '',
        equipmentProvided: 'No',
        equipmentStatus: 'N/A',
        equipmentCondition: 'N/A',
        isActive: true,
      });

      setSelectedAgentId(targetEmpId);
      setSelectedReplacementIds(['']);
    }

    setFormError(null);
  }, [isOpen, editingProject, defaultEmployeeId, initialEmployeeId, initialAgentName, allEmployees]);

  // Lock body scroll + escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = origOverflow;
    };
  }, [isOpen, onClose, isSubmitting]);

  if (!isOpen) return null;

  const handleLanguageToggle = (lang: string) => {
    const current = formData.languages || [];
    if (current.includes(lang)) {
      setFormData({ ...formData, languages: current.filter((l) => l !== lang) });
    } else {
      setFormData({ ...formData, languages: [...current, lang] });
    }
  };

  const handleDayOffToggle = (day: string) => {
    const current = Array.isArray(formData.dayOff)
      ? formData.dayOff
      : typeof formData.dayOff === 'string'
      ? (formData.dayOff as string).split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    if (current.includes(day)) {
      setFormData({ ...formData, dayOff: current.filter((d) => d !== day) });
    } else {
      setFormData({ ...formData, dayOff: [...current, day] });
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedAgentId) {
      setFormError('Veuillez sélectionner un agent dans la liste des employés.');
      return;
    }

    setIsSubmitting(true);
    try {
      const isRepl = formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui';
      const repList = isRepl
        ? Array.isArray(formData.replacementNames)
          ? formData.replacementNames.map((s) => s.trim()).filter(Boolean)
          : extractReplacementList(formData as any)
        : [];
      const repIds = isRepl ? selectedReplacementIds.filter((id) => Boolean(id)) : [];
      const repName = repList.join(', ');

      const isEmpActive = formData.employmentStatus === 'Active' || formData.employmentStatus === 'Actif';
      const activeSchedType = formData.scheduleType || 'Production';
      const activeSchedValue =
        (activeSchedType === 'Training' ? formData.trainingSchedule : formData.productionSchedule) || '';

      const cleanedFormData: Partial<Project> = {
        ...formData,
        scheduleType: activeSchedType,
        productionSchedule: formData.productionSchedule || '',
        trainingSchedule: formData.trainingSchedule || '',
        workSchedule: activeSchedValue,
        isActive: isEmpActive,
        isReplacement: isRepl ? 'Yes' : 'No',
        replacementName: repName,
        remplacantName: repName,
        replacementNames: repList,
        agentName: formData.agentName || '',
        agentId: selectedAgentId,
        agent_id: selectedAgentId,
      };

      let resultProject: Project;

      if (editingProject?.id) {
        resultProject = await projectService.updateProject(editingProject.id, cleanedFormData);

        try {
          const diffDetails = computeProjectDiff(editingProject, cleanedFormData);
          await logHistoryEntry('MODIFIER', diffDetails, effectiveUser || 'Administrateur', {
            projectId: editingProject.id,
            previousState: editingProject,
            newState: cleanedFormData,
          });
        } catch (hErr) {
          console.warn('History log error:', hErr);
        }
      } else {
        resultProject = await projectService.createProject(cleanedFormData);

        try {
          const createDetails = formatProjectCreationDetails(cleanedFormData);
          await logHistoryEntry('AJOUTER NOUVEL LIGNE', createDetails, effectiveUser || 'Administrateur', {
            projectId: resultProject.id,
            newState: cleanedFormData,
          });
        } catch (hErr) {
          console.warn('History log error:', hErr);
        }
      }

      // Synchronize project_agents
      try {
        await projectAgentsService.syncProjectLinks(resultProject.id, selectedAgentId, repIds);
      } catch (paErr) {
        console.warn('Error syncing project_agents:', paErr);
      }

      // Also create/update entry in user_projects for legacy views
      try {
        await supabase.from('user_projects').insert({
          user_information_id: selectedAgentId,
          project_name: resultProject.companyName,
          company_name: resultProject.companyName,
          start_date: resultProject.startDate || new Date().toISOString().split('T')[0],
          status: 'active',
        });
      } catch (upErr) {
        console.warn('user_projects sync non-blocking error:', upErr);
      }

      onSuccess(resultProject);
      onClose();
    } catch (err: any) {
      console.error('Error saving project:', err);
      setFormError(err?.message || 'Une erreur est survenue lors de la sauvegarde du projet.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle employee creation inside the modal
  const handleSaveNewEmployee = async (
    data: Partial<UserInformation>,
    photoFile?: File,
    photo2File?: File,
    photo2Url?: string
  ) => {
    let photoUrl = data.photo_url;
    const tempId = data.id || 'new-' + Date.now();
    const empName = `${data.last_name || ''}_${data.first_name || ''}`.trim() || 'EMPLOYEE';

    if (photoFile) {
      photoUrl = await userInformationService.uploadPhoto(tempId, photoFile, empName);
      data.photo_url = photoUrl;
    }

    if (photo2File) {
      const uploadedPhoto2Url = await userInformationService.uploadSecondaryPhoto(tempId, photo2File, empName);
      data.photo_2_url = uploadedPhoto2Url;
    } else if (photo2Url !== undefined) {
      data.photo_2_url = photo2Url || null;
    }

    const createdUser = await userInformationService.createUser(data);
    await loadEmployees();

    setCreatingEmployee((prev) =>
      prev
        ? {
            ...prev,
            newEmployee: createdUser,
            step: 'confirm',
          }
        : null
    );
  };

  const currentDaysOff: string[] = Array.isArray(formData.dayOff)
    ? formData.dayOff
    : typeof formData.dayOff === 'string'
    ? (formData.dayOff as string).split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={() => !isSubmitting && onClose()}
      />

      <div
        className="relative w-full max-w-4xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[92vh] flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] via-[#FC9905] to-[#110195]" />

        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#110195]/10 dark:bg-[#110195]/30 flex items-center justify-center text-[#110195] dark:text-[#FC9905]">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-serif font-bold text-[#110195] dark:text-white">
                {editingProject ? (isFr ? 'Modifier le projet' : 'Edit Project') : (isFr ? 'Créer un nouveau projet' : 'Add Project')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {editingProject ? `ID: ${editingProject.id}` : 'Remplissez les détails du projet et des affectations'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer disabled:opacity-50"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 text-left">
          {formError && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Company Info */}
          <div className="bg-gray-50/80 dark:bg-gray-900/50 p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-[#110195] dark:text-[#FC9905] mb-3 flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              <span>Informations de l'entreprise</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Nom de l'entreprise <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ex: Teleperformance, Amazon..."
                  value={formData.companyName || ''}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Nom d'utilisateur / Compte Client <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ex: john_tp, account_oss..."
                  value={formData.clientAccount || ''}
                  onChange={(e) => setFormData({ ...formData, clientAccount: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Agent Info */}
          <div className="bg-gray-50/80 dark:bg-gray-900/50 p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-[#110195] dark:text-[#FC9905] mb-3 flex items-center gap-2">
              <User className="w-4 h-4" />
              <span>Affectation de l'Agent</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Agent Principal <span className="text-red-500">*</span>
                </label>
                <EmployeeSelect
                  employees={allEmployees}
                  value={selectedAgentId}
                  currentNameFallback={formData.agentName}
                  onChange={(empId, empName) => {
                    if (!empId) {
                      setSelectedAgentId('');
                      setFormData({ ...formData, agentName: '', agentId: undefined, agent_id: undefined });
                      return;
                    }
                    setConfirmLinkModal({
                      type: 'agent',
                      employeeId: empId,
                      employeeName: empName,
                    });
                  }}
                  onCreateNew={() => {
                    setCreatingEmployee({
                      targetType: 'agent',
                      step: 'auth',
                    });
                  }}
                  placeholder={loadingEmployees ? 'Chargement...' : 'Rechercher un employé...'}
                  disabled={loadingEmployees}
                />
                {selectedAgentId && (
                  <p className="mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                    ✓ Lié à l'employé ID: <span className="font-mono">{selectedAgentId.slice(0, 8)}...</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Y a-t-il des remplaçants ?
                </label>
                <select
                  value={formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui' ? 'Yes' : 'No'}
                  onChange={(e) => {
                    const val = e.target.value;
                    const existingList = extractReplacementList(formData as any);
                    setFormData({
                      ...formData,
                      isReplacement: val,
                      replacementNames: val === 'Yes' ? (existingList.length > 0 ? existingList : ['']) : [],
                      ...(val === 'No' ? { replacementName: '', remplacantName: '' } : {}),
                    });
                  }}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none cursor-pointer"
                >
                  <option value="No">Non (No)</option>
                  <option value="Yes">Oui (Yes)</option>
                </select>
              </div>

              {/* Remplaçants list */}
              {(formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui') && (
                <div className="md:col-span-2 space-y-3 bg-amber-50/70 dark:bg-amber-950/20 p-4 rounded-xl border border-amber-200 dark:border-amber-900/40">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase text-amber-900 dark:text-amber-300">
                      Remplaçant(s) <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const currentList =
                          Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                            ? [...formData.replacementNames]
                            : [''];
                        const updated = [...currentList, ''];
                        setFormData({
                          ...formData,
                          replacementNames: updated,
                          replacementName: updated.filter(Boolean).join(', '),
                          remplacantName: updated.filter(Boolean).join(', '),
                        });
                        setSelectedReplacementIds([...selectedReplacementIds, '']);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#FC9905] hover:bg-orange-600 rounded-lg transition-colors shadow-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Ajouter un remplaçant</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(() => {
                      const currentList =
                        Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                          ? formData.replacementNames
                          : [''];

                      return currentList.map((name, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 z-10 text-xs font-semibold text-amber-600 dark:text-amber-400 pointer-events-none">
                              #{index + 1}
                            </span>
                            <div className="pl-7">
                              <EmployeeSelect
                                employees={allEmployees}
                                value={selectedReplacementIds[index] || ''}
                                currentNameFallback={name}
                                onChange={(empId, empName) => {
                                  if (!empId) {
                                    const updatedIds = [...selectedReplacementIds];
                                    updatedIds[index] = '';
                                    setSelectedReplacementIds(updatedIds);
                                    const updatedNames = [...currentList];
                                    updatedNames[index] = '';
                                    const joined = updatedNames.filter((s) => s.trim()).join(', ');
                                    setFormData({
                                      ...formData,
                                      replacementNames: updatedNames,
                                      replacementName: joined,
                                      remplacantName: joined,
                                    });
                                    return;
                                  }
                                  setConfirmLinkModal({
                                    type: 'replacement',
                                    replacementIndex: index,
                                    employeeId: empId,
                                    employeeName: empName,
                                  });
                                }}
                                onCreateNew={() => {
                                  setCreatingEmployee({
                                    targetType: 'replacement',
                                    replacementIndex: index,
                                    step: 'auth',
                                  });
                                }}
                                placeholder={loadingEmployees ? 'Chargement...' : `Rechercher un remplaçant #${index + 1}...`}
                                disabled={loadingEmployees}
                              />
                            </div>
                          </div>
                          {currentList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const updated = currentList.filter((_, i) => i !== index);
                                const updatedIds = selectedReplacementIds.filter((_, i) => i !== index);
                                const joined = updated.filter((s) => s.trim()).join(', ');
                                setFormData({
                                  ...formData,
                                  replacementNames: updated.length > 0 ? updated : [''],
                                  replacementName: joined,
                                  remplacantName: joined,
                                });
                                setSelectedReplacementIds(updatedIds.length > 0 ? updatedIds : ['']);
                              }}
                              className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                              title="Supprimer ce remplaçant"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Schedule & Shift */}
          <div className="bg-gray-50/80 dark:bg-gray-900/50 p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-[#110195] dark:text-[#FC9905] mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>Horaires & Quart de travail (Shift)</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Type d'horaire
                </label>
                <select
                  value={formData.scheduleType || 'Production'}
                  onChange={(e) => setFormData({ ...formData, scheduleType: e.target.value as any })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                >
                  <option value="Production">Production</option>
                  <option value="Training">Training (Formation)</option>
                </select>
              </div>

              {formData.scheduleType === 'Training' ? (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                    Horaire de formation (Training Schedule)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 09:00 AM - 05:00 PM"
                    value={formData.trainingSchedule || ''}
                    onChange={(e) => setFormData({ ...formData, trainingSchedule: e.target.value })}
                    className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                    Horaire de production (Production Schedule)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 08:00 AM - 04:30 PM"
                    value={formData.productionSchedule || ''}
                    onChange={(e) => setFormData({ ...formData, productionSchedule: e.target.value })}
                    className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Type de Quart (Shift Type)
                </label>
                <select
                  value={formData.shiftType || 'Day Shift'}
                  onChange={(e) => setFormData({ ...formData, shiftType: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                >
                  <option value="Day Shift">Day Shift</option>
                  <option value="Night Shift">Night Shift</option>
                  <option value="Middle Shift">Middle Shift</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Heures hebdomadaires
                </label>
                <input
                  type="text"
                  placeholder="Ex: 40 Hours"
                  value={formData.weeklyHours || ''}
                  onChange={(e) => setFormData({ ...formData, weeklyHours: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>

              {/* Days Off Checkboxes */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">
                  Jours de repos (Day Off)
                </label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleDayOffToggle(day)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        currentDaysOff.includes(day)
                          ? 'bg-[#110195] text-white border-[#110195] shadow-xs'
                          : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#110195]'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Employment & Contract */}
          <div className="bg-gray-50/80 dark:bg-gray-900/50 p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-[#110195] dark:text-[#FC9905] mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>Contrat & Statut</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Type d'emploi
                </label>
                <select
                  value={formData.employmentType || 'Full-time'}
                  onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                >
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contractor">Contractor</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Statut d'emploi
                </label>
                <select
                  value={formData.employmentStatus || 'Active'}
                  onChange={(e) => setFormData({ ...formData, employmentStatus: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Resigned">Resigned</option>
                  <option value="Terminated">Terminated</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Date de début (Start Date)
                </label>
                <input
                  type="date"
                  value={formData.startDate || ''}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Date de fin (End Date)
                </label>
                <input
                  type="date"
                  value={formData.endDate || ''}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Durée de formation
                </label>
                <input
                  type="text"
                  placeholder="Ex: 2 Weeks, 1 Month"
                  value={formData.trainingDuration || ''}
                  onChange={(e) => setFormData({ ...formData, trainingDuration: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Languages & Equipment & Comments */}
          <div className="bg-gray-50/80 dark:bg-gray-900/50 p-5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-[#110195] dark:text-[#FC9905] mb-3 flex items-center gap-2">
              <Globe className="w-4 h-4" />
              <span>Langues, Équipement & Commentaires</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">
                  Langues requises
                </label>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const selected = (formData.languages || []).includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => handleLanguageToggle(lang)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FC9905] text-white border-[#FC9905] shadow-xs'
                            : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#FC9905]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Équipement fourni ?
                </label>
                <select
                  value={formData.equipmentProvided || 'No'}
                  onChange={(e) => setFormData({ ...formData, equipmentProvided: e.target.value })}
                  className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                >
                  <option value="No">Non</option>
                  <option value="Yes">Oui</option>
                </select>
              </div>

              {formData.equipmentProvided === 'Yes' && (
                <>
                  <div className="relative">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                      Statut de l'équipement
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.equipmentStatus ?? ''}
                        onFocus={() => setEquipmentStatusOpen(true)}
                        onBlur={() => setTimeout(() => setEquipmentStatusOpen(false), 150)}
                        onChange={(e) => setFormData({ ...formData, equipmentStatus: e.target.value })}
                        placeholder="Sélectionner ou taper un statut..."
                        className="w-full h-11 pl-4 pr-10 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setEquipmentStatusOpen((prev) => !prev);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                        title="Afficher les options"
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${equipmentStatusOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {equipmentStatusOpen && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden max-h-48 overflow-y-auto">
                        {['In Use', 'Returned', 'Reserved', 'Not Returned', 'N/A'].map((statusOpt) => (
                          <button
                            key={statusOpt}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setFormData({ ...formData, equipmentStatus: statusOpt });
                              setEquipmentStatusOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                              formData.equipmentStatus === statusOpt
                                ? 'bg-[#FC9905]/15 text-[#110195] dark:text-[#FC9905] font-semibold'
                                : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                            }`}
                          >
                            {statusOpt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                      État de l'équipement
                    </label>
                    <select
                      value={formData.equipmentCondition || 'N/A'}
                      onChange={(e) => setFormData({ ...formData, equipmentCondition: e.target.value })}
                      className="w-full h-11 px-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                    >
                      <option value="N/A">N/A</option>
                      <option value="DAMAGED">DAMAGED</option>
                      <option value="NEED REPAIR">NEED REPAIR</option>
                    </select>
                  </div>
                </>
              )}

              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Commentaires / Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Notes additionnelles sur le projet ou l'agent..."
                  value={formData.comments || ''}
                  onChange={(e) => setFormData({ ...formData, comments: e.target.value })}
                  className="w-full p-4 border rounded-xl border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Modal Footer inside form */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#110195] hover:bg-[#1a02d4] text-white font-bold text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingProject ? 'Mettre à jour le projet' : 'Créer le projet'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Sub-Modal: Confirm Link */}
      {confirmLinkModal && (
        <ConfirmLinkModal
          type={confirmLinkModal.type}
          employeeName={confirmLinkModal.employeeName}
          projectCompanyName={formData.companyName || ''}
          project={formData as any}
          onConfirm={() => {
            if (confirmLinkModal.type === 'agent') {
              setSelectedAgentId(confirmLinkModal.employeeId);
              setFormData({
                ...formData,
                agentName: confirmLinkModal.employeeName,
                agentId: confirmLinkModal.employeeId,
                agent_id: confirmLinkModal.employeeId,
              });
            } else if (confirmLinkModal.type === 'replacement' && confirmLinkModal.replacementIndex !== undefined) {
              const idx = confirmLinkModal.replacementIndex;
              const newIds = [...selectedReplacementIds];
              newIds[idx] = confirmLinkModal.employeeId;
              setSelectedReplacementIds(newIds);

              const currentList =
                Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                  ? [...formData.replacementNames]
                  : [''];
              currentList[idx] = confirmLinkModal.employeeName;
              const joined = currentList.filter((s) => s.trim()).join(', ');

              setFormData({
                ...formData,
                replacementNames: currentList,
                replacementName: joined,
                remplacantName: joined,
              });
            }
            setConfirmLinkModal(null);
          }}
          onCancel={() => setConfirmLinkModal(null)}
        />
      )}

      {/* Sub-Modal: Employee Creation Flow */}
      {creatingEmployee && creatingEmployee.step === 'auth' && (
        <EmployeeCreateAuthModal
          isOpen={true}
          onSuccess={(adminUser) => {
            setCreatingEmployee((prev) => (prev ? { ...prev, authUser: adminUser, step: 'create' } : null));
          }}
          onCancel={() => setCreatingEmployee(null)}
        />
      )}

      {creatingEmployee && creatingEmployee.step === 'create' && (
        <EmployeeFormModal
          isOpen={true}
          onClose={() => setCreatingEmployee(null)}
          onSave={handleSaveNewEmployee}
          initialData={null}
          title="Nouvel Employé"
        />
      )}

      {creatingEmployee && creatingEmployee.step === 'confirm' && creatingEmployee.newEmployee && (
        <ConfirmLinkModal
          type={creatingEmployee.targetType}
          employeeName={
            `${creatingEmployee.newEmployee.first_name || ''} ${creatingEmployee.newEmployee.last_name || ''}`.trim() ||
            creatingEmployee.newEmployee.preferred_name ||
            'Nouvel Employé'
          }
          projectCompanyName={formData.companyName || ''}
          project={formData as any}
          onConfirm={() => {
            const emp = creatingEmployee.newEmployee!;
            const fullName =
              `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || emp.preferred_name || 'Nouvel Employé';

            if (creatingEmployee.targetType === 'agent') {
              setSelectedAgentId(emp.id);
              setFormData((prev) => ({
                ...prev,
                agentName: fullName,
                agentId: emp.id,
                agent_id: emp.id,
              }));
            } else if (creatingEmployee.targetType === 'replacement' && creatingEmployee.replacementIndex !== undefined) {
              const idx = creatingEmployee.replacementIndex;
              const newIds = [...selectedReplacementIds];
              newIds[idx] = emp.id;
              setSelectedReplacementIds(newIds);

              const currentList =
                Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                  ? [...formData.replacementNames]
                  : [''];
              currentList[idx] = fullName;
              const joined = currentList.filter((s) => s.trim()).join(', ');

              setFormData((prev) => ({
                ...prev,
                replacementNames: currentList,
                replacementName: joined,
                remplacantName: joined,
              }));
            }
            setCreatingEmployee(null);
          }}
          onCancel={() => setCreatingEmployee(null)}
        />
      )}
    </div>,
    document.body
  );
}

export default ProjectFormModal;
