import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from './firebase';
import { Search, Plus, Edit2, Trash2, Copy, X, Loader2, FilterX, ChevronDown } from 'lucide-react';
import { sanitizeInput } from './utils/security';
import { 
  computeProjectDiff, 
  formatProjectCreationDetails, 
  formatProjectDeletionDetails, 
  logHistoryEntry 
} from './utils/historyHelper';
import { 
  getProjectStatus, 
  extractReplacementList, 
  getCurrentAgent,
  getScheduleType,
  getActiveSchedule
} from './utils/projectStatus';
import { MESSAGES } from './utils/messages';
import { getUserFriendlyErrorMessage } from './utils/errorHandler';

export interface Project {
  id?: string;
  companyName: string;
  clientAccount: string;
  agentName: string;
  scheduleType?: 'Production' | 'Training';
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule: string;
  dayOff: string[];
  weeklyHours: string;
  employmentType: string;
  employmentStatus: string;
  startDate: string;
  endDate: string;
  idCreatedBy: string;
  trainingDuration: string;
  isReplacement: string;
  replacementName?: string;
  remplacantName?: string;
  replacementNames?: string[];
  languages: string[];
  shiftType: string;
  comments: string;
  equipmentProvided: string;
  equipmentStatus: string;
  equipmentCondition: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export default function AdminProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const initialFormState: Project = {
    companyName: '',
    clientAccount: '',
    agentName: '',
    scheduleType: 'Production',
    productionSchedule: '',
    trainingSchedule: '',
    workSchedule: '',
    dayOff: [],
    weeklyHours: '',
    employmentType: 'Full-time',
    employmentStatus: 'Active',
    startDate: '',
    endDate: '',
    idCreatedBy: '',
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
  };
  
  const [formData, setFormData] = useState<Project>(initialFormState);
  const [equipmentStatusOpen, setEquipmentStatusOpen] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, []);

  const safeDateStr = (val: any): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
      if (typeof val.toDate === 'function') {
        return val.toDate().toISOString().split('T')[0];
      }
      if (typeof val.seconds === 'number') {
        return new Date(val.seconds * 1000).toISOString().split('T')[0];
      }
    }
    return String(val);
  };

  const safeFullDateStr = (val: any): string => {
    if (!val) return '';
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

  const fetchProjects = async () => {
    setIsLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'projects'));
      const fetched: Project[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data() as any;
        fetched.push({ 
          ...data, 
          id: doc.id,
          startDate: safeDateStr(data.startDate),
          endDate: safeDateStr(data.endDate),
          createdAt: safeFullDateStr(data.createdAt),
          updatedAt: safeFullDateStr(data.updatedAt)
        } as Project);
      });
      setProjects(fetched);
    } catch (error) {
      console.error('Error fetching projects:', error);
      alert('Impossible de charger les projets.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenModal = (project?: any, isDuplicate = false) => {
    if (project) {
      const isRepl = project.isReplacement === 'Yes' || project.isReplacement === 'Oui';
      const reps = extractReplacementList(project);
      const repName = reps.join(', ') || project.replacementName || project.remplacantName || '';
      const schedType = getScheduleType(project);
      const sanitizedProject = {
        ...project,
        scheduleType: schedType,
        productionSchedule: project.productionSchedule || (schedType === 'Production' ? project.workSchedule : ''),
        trainingSchedule: project.trainingSchedule || (schedType === 'Training' ? project.workSchedule : ''),
        dayOff: Array.isArray(project.dayOff) ? project.dayOff : (typeof project.dayOff === 'string' ? [project.dayOff] : []),
        endDate: project.endDate || '',
        idCreatedBy: project.idCreatedBy || '',
        trainingDuration: project.trainingDuration || '1 Week',
        isReplacement: isRepl ? 'Yes' : 'No',
        replacementName: repName,
        remplacantName: repName,
        replacementNames: reps.length > 0 ? reps : [''],
        languages: project.languages || [],
        comments: project.comments || '',
        equipmentProvided: project.equipmentProvided || 'No',
        equipmentStatus: project.equipmentStatus || 'N/A',
        equipmentCondition: project.equipmentCondition || 'N/A',
        startDate: project.startDate?.toDate ? project.startDate.toDate().toISOString().split('T')[0] : (project.startDate || ''),
      };

      if (isDuplicate) {
        setEditingId(null);
        setFormData({ ...sanitizedProject, id: undefined, companyName: project.companyName + ' (Copy)' });
      } else {
        setEditingId(project.id!);
        setFormData(sanitizedProject);
      }
    } else {
      setEditingId(null);
      setFormData(initialFormState);
    }
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeleteTarget(id);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const target = projects.find(p => p.id === deleteTarget) || { id: deleteTarget };
      const deleteDetails = formatProjectDeletionDetails(target);
      await deleteDoc(doc(db, 'projects', deleteTarget));
      await logHistoryEntry('EFFACER NOUVEL LIGNE', deleteDetails, 'Administrateur');
      setProjects(prev => prev.filter(p => p.id !== deleteTarget));
      setDeleteTarget(null);
    } catch (error: any) {
      alert(getUserFriendlyErrorMessage(error, MESSAGES.ERROR.DELETE));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const isRepl = formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui';
      const repList = isRepl 
        ? (Array.isArray(formData.replacementNames) 
            ? formData.replacementNames.map(s => s.trim()).filter(Boolean) 
            : extractReplacementList(formData))
        : [];
      const repName = repList.join(', ');

      const isEmpActive = formData.employmentStatus === 'Active' || formData.employmentStatus === 'Actif';
      const activeSchedType = formData.scheduleType || 'Production';
      const activeSchedValue = (activeSchedType === 'Training' ? formData.trainingSchedule : formData.productionSchedule) || '';

      const cleanedData: Project = {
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
        updatedAt: new Date().toISOString()
      };

      if (editingId) {
        const originalProject = projects.find(p => p.id === editingId);
        const diffDetails = computeProjectDiff(originalProject, cleanedData);
        await updateDoc(doc(db, 'projects', editingId), cleanedData as any);
        await logHistoryEntry('MODIFIER', diffDetails, 'Administrateur', {
          projectId: editingId,
          previousState: originalProject,
          newState: cleanedData
        });
      } else {
        cleanedData.createdAt = new Date().toISOString();
        await addDoc(collection(db, 'projects'), cleanedData as any);
        const createDetails = formatProjectCreationDetails(cleanedData);
        await logHistoryEntry('AJOUTER NOUVEL LIGNE', createDetails, 'Administrateur');
      }
      setIsModalOpen(false);
      await fetchProjects();
    } catch (error: any) {
      alert(getUserFriendlyErrorMessage(error, MESSAGES.ERROR.SAVE));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLanguageToggle = (lang: string) => {
    setFormData(prev => {
      const langs = prev.languages || [];
      if (langs.includes(lang)) {
        return { ...prev, languages: langs.filter(l => l !== lang) };
      } else {
        return { ...prev, languages: [...langs, lang] };
      }
    });
  };

  const handleDayOffToggle = (day: string) => {
    setFormData(prev => {
      const days = prev.dayOff || [];
      if (days.includes(day)) {
        return { ...prev, dayOff: days.filter(d => d !== day) };
      } else {
        return { ...prev, dayOff: [...days, day] };
      }
    });
  };

  const filteredProjects = projects.filter(p => {
    const q = (searchQuery || '').trim().toLowerCase();
    
    let matchesSearch = true;
    if (q) {
      const companyStr = String(p.companyName || (p as any).company_name || '').toLowerCase();
      const usernameValues = [
        p.clientAccount,
        (p as any).client_account,
        (p as any).username,
        (p as any).user_name,
        (p as any).user_name_on_project,
      ].filter(Boolean).map(v => String(v).trim().toLowerCase());

      const repList = extractReplacementList(p).map(s => String(s).trim().toLowerCase());
      const agentValues = [
        String(p.agentName || (p as any).agent_name || '').trim().toLowerCase(),
        String(getCurrentAgent(p) || '').trim().toLowerCase(),
        String(p.replacementName || p.remplacantName || (p as any).replacement_name || '').trim().toLowerCase(),
        ...repList,
      ].filter(Boolean);

      const matchesCompany = companyStr.includes(q);
      const matchesUsername = usernameValues.some(u => u.includes(q));
      const matchesAgent = agentValues.some(a => a.includes(q));
      const tokens = q.split(/\s+/).filter(Boolean);
      const matchesTokens = tokens.length > 1 && tokens.every(token =>
        companyStr.includes(token) ||
        usernameValues.some(u => u.includes(token)) ||
        agentValues.some(a => a.includes(token))
      );

      matchesSearch = matchesCompany || matchesUsername || matchesAgent || matchesTokens;
    }
    
    const projectStatus = getProjectStatus(p);
    const matchesStatus = statusFilter === 'All' || projectStatus === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-gray-100 dark:border-gray-800 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-[#110195] dark:text-white">Gestion des Projets</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Créez, modifiez et gérez les projets de l'entreprise.</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 bg-[#FC9905] text-white rounded-xl font-bold hover:bg-[#e08905] transition-colors"
        >
          <Plus className="w-5 h-5" /> Ajouter un Projet
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un projet (Entreprise, Compte, Agent)..."
            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#FC9905] outline-none font-medium"
          >
            <option value="All">Tous les statuts</option>
            <option value="Active">Actif (Active)</option>
            <option value="Inactive">Inactif (Inactive)</option>
            <option value="Upcoming">À venir (Upcoming)</option>
            <option value="Terminated">Terminé (Terminated)</option>
          </select>
          {(searchQuery || statusFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
              }}
              className="p-2 text-gray-500 hover:text-red-500 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              title="Réinitialiser les filtres"
            >
              <FilterX className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
        </div>
      ) : (
        <div className="overflow-auto max-h-[75vh] rounded-xl border border-gray-200 dark:border-gray-700">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 sticky top-0 z-30 shadow-sm">
              <tr>
                <th className="px-4 py-3 font-semibold border border-gray-200 dark:border-gray-800 sticky left-0 top-0 z-40 bg-gray-100 dark:bg-gray-800 w-[120px] min-w-[120px] shadow-[1px_0_0_0_rgba(229,231,235,1)] dark:shadow-[1px_0_0_0_rgba(31,41,55,1)]">Status</th>
                <th className="px-4 py-3 font-semibold border border-gray-200 dark:border-gray-800 sticky left-[120px] top-0 z-40 bg-gray-100 dark:bg-gray-800 w-[180px] min-w-[180px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] dark:shadow-[3px_0_6px_-2px_rgba(0,0,0,0.5)]">Company</th>
                <th className="px-4 py-3 font-semibold border border-gray-200 dark:border-gray-800">Username</th>
                <th className="px-4 py-3 font-semibold border border-gray-200 dark:border-gray-800">Agent</th>
                <th className="px-4 py-3 font-semibold border border-gray-200 dark:border-gray-800">Type</th>
                
                <th className="px-4 py-3 font-semibold text-right border border-gray-200 dark:border-gray-800">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-900 dark:text-gray-300">
              {filteredProjects.map(project => {
                const projectStatus = getProjectStatus(project);
                const isTerminated = projectStatus === 'Terminated';
                const isUpcoming = projectStatus === 'Upcoming';
                const isInactive = projectStatus === 'Inactive';
                const isActive = projectStatus === 'Active';

                return (
                  <tr key={project.id} className={`group transition-colors relative ${
                    isTerminated 
                      ? 'bg-[#FEE2E2] dark:bg-[#3B1115] hover:bg-[#FECACA] dark:hover:bg-[#4C171C]' 
                      : isUpcoming
                        ? 'bg-[#FEF3C7] dark:bg-[#382606] hover:bg-[#FDE68A] dark:hover:bg-[#493208]'
                        : 'bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-[#1e293b]'
                  }`}>
                    <td className={`px-4 py-3 border border-gray-200 dark:border-gray-800 sticky left-0 z-20 w-[120px] min-w-[120px] shadow-[1px_0_0_0_rgba(229,231,235,1)] dark:shadow-[1px_0_0_0_rgba(31,41,55,1)] ${
                      isTerminated 
                        ? 'bg-[#FEE2E2] dark:bg-[#3B1115] group-hover:bg-[#FECACA] dark:group-hover:bg-[#4C171C]' 
                        : isUpcoming
                          ? 'bg-[#FEF3C7] dark:bg-[#382606] group-hover:bg-[#FDE68A] dark:group-hover:bg-[#493208]'
                          : 'bg-white dark:bg-gray-900 group-hover:bg-gray-50 dark:group-hover:bg-[#1e293b]'
                    }`}>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                        isTerminated
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300'
                          : isUpcoming
                            ? 'bg-yellow-100 text-amber-800 dark:bg-yellow-500/30 dark:text-amber-300 border border-amber-300'
                            : isActive
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border border-red-300'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          isTerminated ? 'bg-rose-600' : isUpcoming ? 'bg-yellow-500' : isActive ? 'bg-emerald-500' : 'bg-red-500'
                        }`} />
                        {isTerminated ? 'Terminé' : isUpcoming ? 'À venir' : isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className={`px-4 py-3 font-medium border border-gray-200 dark:border-gray-800 sticky left-[120px] z-20 w-[180px] min-w-[180px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] dark:shadow-[3px_0_6px_-2px_rgba(0,0,0,0.5)] truncate ${
                      isTerminated 
                        ? 'bg-[#FEE2E2] dark:bg-[#3B1115] group-hover:bg-[#FECACA] dark:group-hover:bg-[#4C171C]' 
                        : isUpcoming
                          ? 'bg-[#FEF3C7] dark:bg-[#382606] group-hover:bg-[#FDE68A] dark:group-hover:bg-[#493208]'
                          : 'bg-white dark:bg-gray-900 group-hover:bg-gray-50 dark:group-hover:bg-[#1e293b]'
                    }`}>{project.companyName || 'N/A'}</td>
                  <td className="px-4 py-3 border border-gray-200 dark:border-gray-800">{project.clientAccount || 'N/A'}</td>
                  <td className="px-4 py-3 border border-gray-200 dark:border-gray-800">
                    {(project.isReplacement === 'Yes' || project.isReplacement === 'Oui') && (extractReplacementList(project).length > 0) ? (
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs text-red-500 dark:text-red-400 font-medium leading-tight">
                          {project.agentName || 'N/A'}
                        </span>
                        {extractReplacementList(project).map((rep, rIdx, arr) => {
                          const isLatest = rIdx === arr.length - 1;
                          return (
                            <span
                              key={rIdx}
                              className={
                                isLatest
                                  ? "text-sm text-gray-600 dark:text-gray-300 font-semibold leading-snug mt-0.5"
                                  : "text-xs text-red-500 dark:text-red-400 font-medium leading-tight mt-0.5"
                              }
                              title={`Remplaçant ${rIdx + 1}: ${rep}${isLatest ? ' (Actuel)' : ' (Remplacé)'}`}
                            >
                              {rep || 'N/A'}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span>{project.agentName || 'N/A'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 border border-gray-200 dark:border-gray-800">{project.employmentType || 'N/A'}</td>
                  
                  <td className="px-4 py-3 border border-gray-200 dark:border-gray-800">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => handleOpenModal(project)} className="p-1 text-blue-600 hover:bg-blue-50 rounded-lg dark:text-blue-400 dark:hover:bg-blue-900/30" title="Modifier">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleOpenModal(project, true)} className="p-1 text-gray-600 hover:bg-gray-100 rounded-lg dark:text-gray-400 dark:hover:bg-gray-700" title="Dupliquer">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(project.id!)} className="p-1 text-red-600 hover:bg-red-50 rounded-lg dark:text-red-400 dark:hover:bg-red-900/30" title="Supprimer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                    Aucun projet trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Add/Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-gray-100 dark:border-gray-800 relative">
            <div className="sticky top-0 bg-white dark:bg-[#1E293B] z-10 px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
              <h3 className="text-xl font-bold text-[#110195] dark:text-white">
                {editingId ? 'Edit Project' : 'Add Project'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              
              {/* Section 1: Company Info */}
              <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Company Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Company Name</label>
                    <input required type="text" value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Username</label>
                    <input required type="text" value={formData.clientAccount} onChange={e => setFormData({...formData, clientAccount: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                </div>
              </div>

              {/* Section 2: Agent Info */}
              <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Agent Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Agent Name</label>
                    <input required type="text" value={formData.agentName} onChange={e => setFormData({...formData, agentName: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Replacement</label>
                    <select 
                      value={formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui' ? 'Yes' : 'No'} 
                      onChange={e => {
                        const val = e.target.value;
                        const existingList = extractReplacementList(formData);
                        setFormData({
                          ...formData, 
                          isReplacement: val,
                          replacementNames: val === 'Yes' ? (existingList.length > 0 ? existingList : ['']) : [],
                          ...(val === 'No' ? { replacementName: '', remplacantName: '' } : {})
                        });
                      }} 
                      className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white"
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  {(formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui') && (
                    <div className="md:col-span-2 space-y-3 bg-amber-50/70 dark:bg-amber-950/20 p-4 rounded-xl border border-amber-200 dark:border-amber-900/40">
                      <div className="flex items-center justify-between">
                        <label className="block text-sm font-bold text-amber-900 dark:text-amber-300">
                          Replacement(s) <span className="text-red-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const currentList = Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                              ? [...formData.replacementNames]
                              : (extractReplacementList(formData).length > 0 ? extractReplacementList(formData) : ['']);
                            const updated = [...currentList, ''];
                            const joined = updated.filter(s => s.trim()).join(', ');
                            setFormData({
                              ...formData,
                              replacementNames: updated,
                              replacementName: joined,
                              remplacantName: joined,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#FC9905] hover:bg-orange-600 rounded-lg transition-colors shadow-sm cursor-pointer"
                          title="Add another replacement"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                          <span>Add Replacement</span>
                        </button>
                      </div>

                      {/* List of replacement inputs */}
                      <div className="space-y-2">
                        {(() => {
                          const currentList = Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                            ? formData.replacementNames
                            : (extractReplacementList(formData).length > 0 ? extractReplacementList(formData) : ['']);
                          
                          return currentList.map((name, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                  #{index + 1}
                                </span>
                                <input
                                  required={index === 0 && currentList.length === 1}
                                  type="text"
                                  placeholder={`Ex: Replacement ${index + 1}`}
                                  value={name}
                                  onChange={e => {
                                    const updated = [...currentList];
                                    updated[index] = e.target.value;
                                    const joined = updated.filter(s => s.trim()).join(', ');
                                    setFormData({
                                      ...formData,
                                      replacementNames: updated,
                                      replacementName: joined,
                                      remplacantName: joined,
                                    });
                                  }}
                                  className="w-full pl-9 pr-3 py-2 border border-amber-300 dark:border-amber-700/60 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none text-sm"
                                />
                              </div>
                              {currentList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = currentList.filter((_, i) => i !== index);
                                    const joined = updated.filter(s => s.trim()).join(', ');
                                    setFormData({
                                      ...formData,
                                      replacementNames: updated.length > 0 ? updated : [''],
                                      replacementName: joined,
                                      remplacantName: joined,
                                    });
                                  }}
                                  className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                  title="Remove this replacement"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ));
                        })()}
                      </div>
                      <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                        You can add as many replacements as needed by clicking the '+' button.
                      </p>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Employment Type</label>
                    <select value={formData.employmentType} onChange={e => setFormData({...formData, employmentType: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white">
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Temporary">Temporary</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Employment Status</label>
                    <select 
                      value={formData.employmentStatus} 
                      onChange={e => {
                        const val = e.target.value;
                        setFormData({
                          ...formData, 
                          employmentStatus: val,
                          isActive: val === 'Active' || val === 'Actif'
                        });
                      }} 
                      className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Upcoming">Upcoming</option>
                      <option value="Terminated">Terminated</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Languages (Multiple Selection)</label>
                    <div className="flex flex-wrap gap-2">
                      {['English', 'French', 'Haitian Creole', 'Spanish'].map(lang => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => handleLanguageToggle(lang)}
                          className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-colors ${
                            formData.languages?.includes(lang)
                              ? 'bg-[#110195] text-white border-[#110195]'
                              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Schedule */}
              <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Schedule</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Type d'horaire / Schedule Type</label>
                    <div className="flex gap-4 mb-4">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, scheduleType: 'Production' })}
                        className={`flex-1 py-2 px-4 rounded-xl border font-bold text-center transition-all ${
                          (formData.scheduleType || 'Production') === 'Production'
                            ? 'bg-[#110195] text-white border-[#110195] shadow-sm'
                            : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        Production
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, scheduleType: 'Training' })}
                        className={`flex-1 py-2 px-4 rounded-xl border font-bold text-center transition-all ${
                          formData.scheduleType === 'Training'
                            ? 'bg-[#110195] text-white border-[#110195] shadow-sm'
                            : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        Training / Formation
                      </button>
                    </div>

                    {(formData.scheduleType || 'Production') === 'Production' ? (
                      <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Production Schedule</label>
                        <input
                          id="form-field-productionSchedule"
                          type="text"
                          placeholder="Ex: 9AM - 5PM EST (Production)"
                          value={formData.productionSchedule || ''}
                          onChange={e => setFormData({ ...formData, productionSchedule: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Training Schedule</label>
                        <input
                          id="form-field-trainingSchedule"
                          type="text"
                          placeholder="Ex: 8AM - 4PM EST (Training)"
                          value={formData.trainingSchedule || ''}
                          onChange={e => setFormData({ ...formData, trainingSchedule: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
                        />
                      </div>
                    )}
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Days Off</label>
                    <div className="flex flex-wrap gap-2">
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => handleDayOffToggle(day)}
                          className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-colors ${
                            formData.dayOff?.includes(day)
                              ? 'bg-[#110195] text-white border-[#110195]'
                              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Weekly Hours</label>
                    <input type="text" placeholder="Ex: 40" value={formData.weeklyHours || ''} onChange={e => setFormData({...formData, weeklyHours: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Shift Type</label>
                    <select value={formData.shiftType || 'Day Shift'} onChange={e => setFormData({...formData, shiftType: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white">
                      <option value="Day Shift">Day Shift</option>
                      <option value="Night Shift">Night Shift</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Start Date</label>
                    <input type="date" value={formData.startDate || ''} onChange={e => setFormData({...formData, startDate: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">End Date</label>
                    <input type="date" value={formData.endDate || ''} onChange={e => setFormData({...formData, endDate: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                </div>
              </div>

              {/* Section 4: Equipment & Other */}
              <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Equipment & Other</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Equipment Provided</label>
                    <select value={formData.equipmentProvided} onChange={e => setFormData({...formData, equipmentProvided: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div className="relative">
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Equipment Status</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.equipmentStatus ?? ''}
                        onFocus={() => setEquipmentStatusOpen(true)}
                        onBlur={() => setTimeout(() => setEquipmentStatusOpen(false), 150)}
                        onChange={e => setFormData({ ...formData, equipmentStatus: e.target.value })}
                        placeholder="Select or type custom status..."
                        className="w-full pl-3 pr-9 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#FC9905]"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setEquipmentStatusOpen(prev => !prev);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                        title="Show options"
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${equipmentStatusOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {equipmentStatusOpen && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
                        {['In Use', 'Returned', 'Reserved', 'Not Returned', 'N/A'].map(status => (
                          <button
                            key={status}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setFormData({ ...formData, equipmentStatus: status });
                              setEquipmentStatusOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-sm transition-colors cursor-pointer ${
                              formData.equipmentStatus === status
                                ? 'bg-[#FC9905]/15 text-[#110195] dark:text-[#FC9905] font-semibold'
                                : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Equipment Condition</label>
                    <select value={formData.equipmentCondition} onChange={e => setFormData({...formData, equipmentCondition: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white">
                      {['N/A', 'DAMAGED', 'NEED REPAIR'].map(cond => (
                        <option key={cond} value={cond}>{cond}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Training Duration</label>
                    <input type="text" placeholder="Ex: 2 Weeks" value={formData.trainingDuration || ''} onChange={e => setFormData({...formData, trainingDuration: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Created By (ID)</label>
                    <input type="text" value={formData.idCreatedBy || ''} onChange={e => setFormData({...formData, idCreatedBy: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Comments</label>
                    <textarea rows={3} value={formData.comments || ''} onChange={e => setFormData({...formData, comments: e.target.value})} className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700 text-gray-900 dark:text-white"></textarea>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl font-medium transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-[#110195] text-white rounded-xl font-medium hover:bg-blue-800 transition-colors flex items-center gap-2 disabled:opacity-50">
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Update' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4 mx-auto">
                <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-center text-gray-900 dark:text-white mb-2">
                Supprimer le projet
              </h3>
              <p className="text-center text-gray-600 dark:text-gray-300 mb-6">
                Êtes-vous sûr de vouloir supprimer ce projet ? Cette action est irréversible.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2.5 text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {isDeleting ? 'Suppression...' : 'Supprimer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
