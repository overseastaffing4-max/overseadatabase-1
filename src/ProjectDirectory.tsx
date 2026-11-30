import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  Search, Loader2, Edit2, Trash2, Plus, Copy, Lock, X, Save, 
  Briefcase, FilterX, ArrowUpDown, FolderKanban, CheckCircle2, 
  XCircle, Settings, MessageSquare, Maximize2, Check, 
  ArrowRight, ArrowLeft, ArrowUp, ArrowDown, Building2, User, 
  Clock, Calendar, Globe, Sun, Laptop, GraduationCap, Users, 
  UserCheck, Activity, Archive, Download, ChevronUp, ChevronDown,
  ShieldCheck, Eye
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { Link } from 'react-router-dom';
import Navbar from './Navbar';
import ProjectDetailsModal from './components/admin/ProjectDetailsModal';
import EmployeeDetailsModal from './components/admin/EmployeeDetailsModal';
import ProjectPinActionModal from './components/admin/project/ProjectPinActionModal';
import ProjectFormModal from './components/admin/project/ProjectFormModal';
import EmployeeSelect from './components/EmployeeSelect';
import ConfirmLinkModal from './components/ConfirmLinkModal';
import EmployeeCreateAuthModal from './components/EmployeeCreateAuthModal';
import EmployeeFormModal from './components/admin/EmployeeFormModal';
import { userInformationService } from './services/userInformationService';
import { projectAgentsService } from './services/projectAgentsService';
import { UserInformation } from './types/userInformation';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  computeProjectDiff, 
  formatProjectCreationDetails, 
  formatProjectDeletionDetails, 
  logHistoryEntry 
} from './utils/historyHelper';
import { 
  getProjectStatus, 
  getProjectStatusLabel,
  extractReplacementList,
  getCurrentAgent,
  getScheduleType,
  getActiveSchedule
} from './utils/projectStatus';
import { MESSAGES } from './utils/messages';
import { getUserFriendlyErrorMessage } from './utils/errorHandler';
import { PinModal } from './components/ui/PinModal';
import { siteService } from './services/siteService';
import { projectService, Project } from './services/projectService';
import { projectCredentialsService, Credential } from './services/projectCredentialsService';
import { projectHistoryService } from './services/projectHistoryService';
import { supabase } from './lib/supabase';

export type { Project };

type SortField = 'companyName' | 'agentName' | 'startDate' | 'endDate' | 'isActive';
type SortOrder = 'asc' | 'desc';

export const TABLE_COLUMNS = [
  'isActive',
  'companyName',
  'clientAccount',
  'agentName',
  'workSchedule',
  'dayOff',
  'weeklyHours',
  'employmentType',
  'employmentStatus',
  'startDate',
  'endDate',
  'trainingDuration',
  'isReplacement',
  'languages',
  'shiftType',
  'equipmentProvided',
  'equipmentStatus',
  'equipmentCondition',
  'comments'
] as const;

const HighlightMatch = ({ text, query }: { text: string | null | undefined, query: string }) => {
  const displayVal = text && String(text).trim().length > 0 ? String(text) : 'N/A';
  if (displayVal === 'N/A' && (!text || String(text).trim().length === 0)) {
    return <span className="text-gray-400 dark:text-gray-500 italic">N/A</span>;
  }
  if (!query || !query.trim()) return <>{displayVal}</>;
  
  const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = displayVal.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi'));
  return (
    <>
      {parts.map((part, index) => 
        (part || '').toLowerCase() === (query || '').trim().toLowerCase() ? (
          <mark 
            key={index} 
            className="search-highlight-match bg-yellow-300 dark:bg-yellow-500/80 text-gray-900 dark:text-white rounded-sm px-0.5 transition-all duration-200 inline-block font-semibold"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
};

const normalizePersonName = (val?: string | null): string =>
  String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');

function ReplacementNameButton({
  name,
  projectId,
  replacementMap,
  resolveEmployeeId,
  onOpen,
  searchQuery,
}: {
  key?: React.Key;
  name: string;
  projectId: string;
  replacementMap: Map<string, string>;
  resolveEmployeeId?: (projectId: string, name: string, preferredRole?: 'agent' | 'replacement') => string | undefined;
  onOpen: (id: string) => void;
  searchQuery: string;
}) {
  const userId = resolveEmployeeId
    ? resolveEmployeeId(projectId, name, 'replacement')
    : replacementMap.get(`${projectId}|${normalizePersonName(name)}`);
  if (!userId) {
    return (
      <span className="text-xs text-gray-500 dark:text-gray-400 font-medium italic">
        <HighlightMatch text={name} query={searchQuery} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(userId);
      }}
      className="text-xs font-semibold text-[#110195] dark:text-blue-400 hover:text-[#FC9905] dark:hover:text-[#FC9905] hover:underline transition-colors cursor-pointer text-left"
      title="Voir la fiche employé"
    >
      <HighlightMatch text={name} query={searchQuery} />
    </button>
  );
}

export default function ProjectDirectory() {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const handleLockPage = () => {
    setIsProjectModalOpen(false);
    setIsPinModalOpen(false);
    setViewingCellModal(null);
    window.dispatchEvent(new CustomEvent('project_lock'));
  };
  
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  const [sortField, setSortField] = useState<SortField>('companyName');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Employee details modal state & project agents lookup maps
  const [selectedEmployee, setSelectedEmployee] = useState<UserInformation | null>(null);
  const [replacementMap, setReplacementMap] = useState<Map<string, string>>(new Map());
  const [agentMap, setAgentMap] = useState<Map<string, string>>(new Map());

  // Liste des employés disponibles pour les dropdowns
  const [allEmployees, setAllEmployees] = useState<UserInformation[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  // Modale de confirmation de liaison
  const [confirmLinkModal, setConfirmLinkModal] = useState<{
    type: 'agent' | 'replacement';
    replacementIndex?: number;
    employeeId: string;
    employeeName: string;
  } | null>(null);

  // IDs des employés sélectionnés (pour la liaison)
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [selectedReplacementIds, setSelectedReplacementIds] = useState<string[]>(['']);

  // État du flux de création d'employé depuis le formulaire projet (auth -> create -> confirm)
  const [creatingEmployee, setCreatingEmployee] = useState<{
    targetType: 'agent' | 'replacement';
    replacementIndex?: number;
    authUser?: any;
    newEmployee?: UserInformation;
    step: 'auth' | 'create' | 'confirm';
  } | null>(null);

  const loadEmployees = async () => {
    setLoadingEmployees(true);
    try {
      const users = await userInformationService.getAllUsers();
      // PAS DE FILTRE DE STATUT — tous les employés apparaissent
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
      console.error('Error loading employees:', err);
      return [];
    } finally {
      setLoadingEmployees(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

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

    // Recharger la liste des employés
    await loadEmployees();

    // Logger la création
    try {
      await logHistoryEntry(
        'CRÉATION EMPLOYÉ',
        `Création du nouvel employé [${createdUser.first_name || ''} ${createdUser.last_name || ''}] (${createdUser.role || 'staff'}) depuis le formulaire de projet.`,
        creatingEmployee?.authUser || 'Administrateur'
      );
    } catch (histErr) {
      console.warn('Erreur logHistoryEntry:', histErr);
    }

    // Passer à l'étape suivante : confirmation de liaison
    setCreatingEmployee(prev => prev ? {
      ...prev,
      newEmployee: createdUser,
      step: 'confirm',
    } : null);
  };

  const openEmployeeProfile = async (employeeId: string) => {
    if (!employeeId) return;
    try {
      const user = await userInformationService.getUserById(employeeId);
      if (user) setSelectedEmployee(user);
    } catch (err) {
      console.error('Error loading employee:', err);
    }
  };

  const handleOpenEmployee = (employeeId: string) => {
    if (!employeeId) return;
    setPendingEmployeeId(employeeId);
    setPinTargetProject(null);
    setPinAction('view_employee');
    setEnteredPin('');
    setPinError('');
    setIsPinModalOpen(true);
  };

  const employeeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    allEmployees.forEach((emp) => {
      const firstLast = normalizePersonName(`${emp.first_name || ''} ${emp.last_name || ''}`);
      const lastFirst = normalizePersonName(`${emp.last_name || ''} ${emp.first_name || ''}`);
      const preferred = normalizePersonName(emp.preferred_name);
      if (firstLast) map.set(firstLast, emp.id);
      if (lastFirst && !map.has(lastFirst)) map.set(lastFirst, emp.id);
      if (preferred && !map.has(preferred)) map.set(preferred, emp.id);
    });
    return map;
  }, [allEmployees]);

  const resolveEmployeeId = (
    projectId: string,
    name: string,
    preferredRole: 'agent' | 'replacement' = 'replacement'
  ): string | undefined => {
    const norm = normalizePersonName(name);
    if (!norm) return undefined;
    if (preferredRole === 'replacement') {
      return (
        replacementMap.get(`${projectId}|${norm}`) ||
        agentMap.get(`${projectId}|${norm}`) ||
        employeeNameMap.get(norm)
      );
    }
    return (
      agentMap.get(`${projectId}|${norm}`) ||
      replacementMap.get(`${projectId}|${norm}`) ||
      employeeNameMap.get(norm)
    );
  };

  const fetchProjectAgentsMap = async () => {
    try {
      const { data: allProjectAgents, error: paError } = await supabase
        .from('project_agents')
        .select('project_id, user_information_id, role');

      if (paError) {
        console.warn('Error loading project_agents:', paError);
        return;
      }

      const empById = new Map<string, UserInformation>();
      allEmployees.forEach((e) => empById.set(e.id, e));

      // Fallback fetch if allEmployees hasn't loaded yet
      if (empById.size === 0 && (allProjectAgents || []).length > 0) {
        const users = await userInformationService.getAllUsers();
        users.forEach((e) => empById.set(e.id, e));
      }

      const repMap = new Map<string, string>();
      const agMap = new Map<string, string>();

      (allProjectAgents || []).forEach((row: any) => {
        const emp = empById.get(row.user_information_id);
        if (!emp) return;

        const firstLast = normalizePersonName(`${emp.first_name || ''} ${emp.last_name || ''}`);
        const lastFirst = normalizePersonName(`${emp.last_name || ''} ${emp.first_name || ''}`);
        const preferred = normalizePersonName(emp.preferred_name);

        const targetMap = row.role === 'replacement' ? repMap : row.role === 'agent' ? agMap : null;
        if (!targetMap) return;

        if (firstLast) targetMap.set(`${row.project_id}|${firstLast}`, row.user_information_id);
        if (lastFirst) targetMap.set(`${row.project_id}|${lastFirst}`, row.user_information_id);
        if (preferred) targetMap.set(`${row.project_id}|${preferred}`, row.user_information_id);
      });

      setReplacementMap(repMap);
      setAgentMap(agMap);
    } catch (err) {
      console.warn('Error loading project_agents map:', err);
    }
  };

  useEffect(() => {
    fetchProjectAgentsMap();
  }, [projects, allEmployees]);

  // Horizontal scroll state for minimizing sticky columns
  const [isScrolledX, setIsScrolledX] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const handleTableScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    if (scrollLeft > 15 && !isScrolledX) {
      setIsScrolledX(true);
    } else if (scrollLeft <= 15 && isScrolledX) {
      setIsScrolledX(false);
    }
  };

  // Keyboard navigation for highlighted search results
  const currentMatchIndexRef = useRef<number>(-1);
  const [matchStats, setMatchStats] = useState({ current: 0, total: 0 });

  const applyActiveHighlight = (currentIndex: number, matches: NodeListOf<Element>) => {
    matches.forEach((el, idx) => {
      if (idx === currentIndex) {
        el.classList.remove('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.add(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      } else {
        el.classList.add('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.remove(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      }
    });
  };

  const scrollToMatch = (activeMatch: HTMLElement) => {
    // If the match is inside a cell, identify its row & column
    const parentTd = activeMatch.closest('td');
    if (parentTd && parentTd.id) {
      const parts = parentTd.id.split('-');
      if (parts.length === 3) {
        const r = parseInt(parts[1], 10);
        const c = parseInt(parts[2], 10);
        if (!isNaN(r) && !isNaN(c)) {
          setSelectedCell({ rowIdx: r, colIdx: c });
        }
      }
    }

    if (tableContainerRef.current) {
      const container = tableContainerRef.current;
      const elRect = activeMatch.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const stickyWidth = isScrolledX ? 240 : 320;
      const stickyHeaderHeight = 60;

      let scrollByX = 0;
      let scrollByY = 0;

      if (elRect.left < containerRect.left + stickyWidth) {
        scrollByX = elRect.left - (containerRect.left + stickyWidth) - 24;
      } else if (elRect.right > containerRect.right) {
        scrollByX = elRect.right - containerRect.right + 24;
      }

      if (elRect.top < containerRect.top + stickyHeaderHeight) {
        scrollByY = elRect.top - (containerRect.top + stickyHeaderHeight) - 24;
      } else if (elRect.bottom > containerRect.bottom) {
        scrollByY = elRect.bottom - containerRect.bottom + 24;
      }

      if (scrollByX !== 0 || scrollByY !== 0) {
        container.scrollBy({ left: scrollByX, top: scrollByY, behavior: 'smooth' });
      }
    }

    activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  };

  const navigateMatch = (direction: 'next' | 'prev') => {
    if (!searchQuery || !searchQuery.trim()) return;
    const matches = document.querySelectorAll('.search-highlight-match');
    if (matches.length === 0) return;

    let currentIndex = currentMatchIndexRef.current;
    if (direction === 'next') {
      currentIndex = currentIndex + 1;
      if (currentIndex >= matches.length || currentIndex < 0) currentIndex = 0;
    } else {
      currentIndex = currentIndex - 1;
      if (currentIndex < 0) currentIndex = matches.length - 1;
    }
    currentMatchIndexRef.current = currentIndex;

    applyActiveHighlight(currentIndex, matches);

    const activeMatch = matches[currentIndex] as HTMLElement;
    if (activeMatch) {
      scrollToMatch(activeMatch);
    }

    setMatchStats({ current: currentIndex + 1, total: matches.length });
  };

  useEffect(() => {
    currentMatchIndexRef.current = -1;
    const updateStats = () => {
      if (!searchQuery || !searchQuery.trim()) {
        setMatchStats({ current: 0, total: 0 });
        return;
      }
      const matches = document.querySelectorAll('.search-highlight-match');
      if (matches.length > 0) {
        currentMatchIndexRef.current = 0;
        applyActiveHighlight(0, matches);
        setMatchStats({ current: 1, total: matches.length });
        const firstMatch = matches[0] as HTMLElement;
        if (firstMatch) {
          scrollToMatch(firstMatch);
        }
      } else {
        setMatchStats({ current: 0, total: 0 });
      }
    };
    const t = setTimeout(updateStats, 80);
    return () => clearTimeout(t);
  }, [searchQuery, statusFilter, projects]);



  // Cell Selection & Full Detail Modal state
  const [selectedCell, setSelectedCell] = useState<{ rowIdx: number; colIdx: number } | null>(null);
  const [viewingCellModal, setViewingCellModal] = useState<{
    project: Project;
    colKey: typeof TABLE_COLUMNS[number];
    colIdx: number;
  } | null>(null);
  const [copiedCellValue, setCopiedCellValue] = useState(false);
  const [targetEditField, setTargetEditField] = useState<string | null>(null);

  const getColumnLabel = (colKey: typeof TABLE_COLUMNS[number], isFrench: boolean): string => {
    switch (colKey) {
      case 'isActive': return isFrench ? 'Statut du Projet' : 'Project Status';
      case 'companyName': return isFrench ? "Nom de l'Entreprise" : 'Company Name';
      case 'clientAccount': return isFrench ? 'Username' : 'Username';
      case 'agentName': return isFrench ? "Nom de l'Agent" : 'Agent Name';
      case 'workSchedule': return isFrench ? 'Horaires de Travail' : 'Work Schedule';
      case 'dayOff': return isFrench ? 'Jours de Repos (Day Off)' : 'Days Off';
      case 'weeklyHours': return isFrench ? 'Heures par Semaine' : 'Weekly Hours';
      case 'employmentType': return isFrench ? "Type d'Emploi" : 'Employment Type';
      case 'employmentStatus': return isFrench ? "Statut de l'Emploi" : 'Employment Status';
      case 'startDate': return isFrench ? 'Date de Début' : 'Start Date';
      case 'endDate': return isFrench ? 'Date de Fin' : 'End Date';
      case 'trainingDuration': return isFrench ? 'Durée de Formation' : 'Training Duration';
      case 'isReplacement': return isFrench ? 'Statut de Remplacement' : 'Replacement Status';
      case 'languages': return isFrench ? 'Langues' : 'Languages';
      case 'shiftType': return isFrench ? 'Type de Quart (Shift)' : 'Shift Type';
      case 'equipmentProvided': return isFrench ? 'Équipement Fourni' : 'Equipment Provided';
      case 'equipmentStatus': return isFrench ? "Statut de l'Équipement" : 'Equipment Status';
      case 'equipmentCondition': return isFrench ? "Condition de l'Équipement" : 'Equipment Condition';
      case 'comments': return isFrench ? 'Commentaires du Projet' : 'Project Comments';
      default: return colKey;
    }
  };

  const getColumnIcon = (colKey: typeof TABLE_COLUMNS[number]) => {
    switch (colKey) {
      case 'isActive': return Activity;
      case 'companyName': return Building2;
      case 'clientAccount': return Briefcase;
      case 'agentName': return User;
      case 'workSchedule': return Clock;
      case 'dayOff': return Calendar;
      case 'weeklyHours': return Clock;
      case 'employmentType': return Briefcase;
      case 'employmentStatus': return UserCheck;
      case 'startDate': return Calendar;
      case 'endDate': return Calendar;
      case 'trainingDuration': return GraduationCap;
      case 'isReplacement': return Users;
      case 'languages': return Globe;
      case 'shiftType': return Sun;
      case 'equipmentProvided': return Laptop;
      case 'equipmentStatus': return Laptop;
      case 'equipmentCondition': return Laptop;
      case 'comments': return MessageSquare;
      default: return Briefcase;
    }
  };

  const getColumnCopyValue = (colKey: typeof TABLE_COLUMNS[number], project: Project): string => {
    switch (colKey) {
      case 'isActive': {
        const status = getProjectStatus(project);
        if (status === 'Terminated') return 'Terminé / Terminated';
        if (status === 'Upcoming') return 'À venir / Upcoming';
        if (status === 'Active') return 'Actif / Active';
        return 'Inactif / Inactive';
      }
      case 'companyName': return project.companyName || 'N/A';
      case 'clientAccount': return project.clientAccount || 'N/A';
      case 'agentName': return getCurrentAgent(project) || project.agentName || 'N/A';
      case 'workSchedule': {
        const sched = getActiveSchedule(project);
        if (!sched) return 'N/A';
        const type = getScheduleType(project);
        const label = type === 'Training' ? (isFr ? 'Formation' : 'Training') : 'Production';
        return `[${label}] ${sched}`;
      }
      case 'dayOff': return Array.isArray(project.dayOff) ? (project.dayOff.length > 0 ? project.dayOff.join(', ') : 'N/A') : (project.dayOff || 'N/A');
      case 'weeklyHours': return project.weeklyHours || 'N/A';
      case 'employmentType': return project.employmentType || 'N/A';
      case 'employmentStatus': return project.employmentStatus || 'N/A';
      case 'startDate': return project.startDate || 'N/A';
      case 'endDate': return project.endDate || 'N/A';
      case 'trainingDuration': return project.trainingDuration || 'N/A';
      case 'isReplacement': {
        const reps = extractReplacementList(project);
        return (project.isReplacement === 'Yes' || project.isReplacement === 'Oui')
          ? `Oui / Yes (Remplaçant${reps.length > 1 ? 's' : ''}: ${reps.join(', ') || 'N/A'})`
          : 'Non / No';
      }
      case 'languages': return Array.isArray(project.languages) ? (project.languages.length > 0 ? project.languages.join(', ') : 'N/A') : (typeof project.languages === 'string' && project.languages ? project.languages : 'N/A');
      case 'shiftType': return project.shiftType || 'N/A';
      case 'equipmentProvided': return project.equipmentProvided || 'N/A';
      case 'equipmentStatus': return project.equipmentStatus || 'N/A';
      case 'equipmentCondition': return project.equipmentCondition || 'N/A';
      case 'comments': return project.comments || 'N/A';
      default: return 'N/A';
    }
  };

  const openCellModal = (project: Project, colKey: typeof TABLE_COLUMNS[number], colIdx: number) => {
    setViewingCellModal({ project, colKey, colIdx });
    setCopiedCellValue(false);
  };

  const handleCellClick = (rIdx: number, cIdx: number, project: Project) => {
    if (selectedCell?.rowIdx === rIdx && selectedCell?.colIdx === cIdx) {
      // Second click on the same selected cell: open the detail modal with edit & close!
      const colKey = TABLE_COLUMNS[cIdx];
      openCellModal(project, colKey, cIdx);
    } else {
      // First click: select the cell
      setSelectedCell({ rowIdx: rIdx, colIdx: cIdx });
    }
  };

  const handleCellDoubleClick = (rIdx: number, cIdx: number, project: Project) => {
    setSelectedCell({ rowIdx: rIdx, colIdx: cIdx });
    const colKey = TABLE_COLUMNS[cIdx];
    openCellModal(project, colKey, cIdx);
  };

  const isCellSelected = (rIdx: number, cIdx: number) => {
    return selectedCell?.rowIdx === rIdx && selectedCell?.colIdx === cIdx;
  };

  
  // PIN and Action state
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pinAction, setPinAction] = useState<'add' | 'edit' | 'delete' | 'download' | 'view_employee' | null>(null);
  const [pinTargetProject, setPinTargetProject] = useState<Project | null>(null);
  const [pendingEmployeeId, setPendingEmployeeId] = useState<string | null>(null);
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState<any>(null);

  // PDF Column Selection Modal State
  const pdfColumnDefinitions = [
    {
      key: 'status',
      labelFr: 'Statut (Status)',
      labelEn: 'Status',
      getValue: (p: Project, fr: boolean) => getProjectStatusLabel(getProjectStatus(p), fr),
    },
    {
      key: 'companyName',
      labelFr: 'Entreprise (Company)',
      labelEn: 'Company',
      getValue: (p: Project) => p.companyName || '',
    },
    {
      key: 'clientAccount',
      labelFr: 'Compte / Username',
      labelEn: 'Username',
      getValue: (p: Project) => p.clientAccount || '',
    },
    {
      key: 'clientRole',
      labelFr: 'Rôle (Role)',
      labelEn: 'Role',
      getValue: (p: Project) => p.clientRole || '',
    },
    {
      key: 'agentName',
      labelFr: 'Agent',
      labelEn: 'Agent',
      getValue: (p: Project) => getCurrentAgent(p) || p.agentName || '',
    },
    {
      key: 'workSchedule',
      labelFr: 'Horaire (Work Schedule)',
      labelEn: 'Work Schedule',
      getValue: (p: Project, fr: boolean) =>
        getActiveSchedule(p)
          ? `[${getScheduleType(p) === 'Training' ? (fr ? 'Formation' : 'Training') : 'Production'}] ${getActiveSchedule(p)}`
          : '',
    },
    {
      key: 'dayOff',
      labelFr: 'Jours de repos (Day Off)',
      labelEn: 'Day Off',
      getValue: (p: Project) => (Array.isArray(p.dayOff) ? p.dayOff.join(', ') : p.dayOff || ''),
    },
    {
      key: 'weeklyHours',
      labelFr: 'Heures / Semaine (Weekly Hours)',
      labelEn: 'Weekly Hours',
      getValue: (p: Project) => p.weeklyHours || '',
    },
    {
      key: 'employmentType',
      labelFr: "Type d'emploi (Employment Type)",
      labelEn: 'Employment Type',
      getValue: (p: Project) => p.employmentType || '',
    },
    {
      key: 'employmentStatus',
      labelFr: "Statut d'emploi (Employment Status)",
      labelEn: 'Employment Status',
      getValue: (p: Project) => p.employmentStatus || '',
    },
    {
      key: 'startDate',
      labelFr: 'Date de début (Start Date)',
      labelEn: 'Start Date',
      getValue: (p: Project) => p.startDate || '',
    },
    {
      key: 'endDate',
      labelFr: 'Date de fin (End Date)',
      labelEn: 'End Date',
      getValue: (p: Project) => p.endDate || '',
    },
    {
      key: 'trainingDuration',
      labelFr: 'Durée formation (Training)',
      labelEn: 'Training Duration',
      getValue: (p: Project) => p.trainingDuration || '',
    },
    {
      key: 'isReplacement',
      labelFr: 'Remplacement (Replacement)',
      labelEn: 'Is Replacement',
      getValue: (p: Project) => {
        const isRepl = p.isReplacement === 'Yes' || p.isReplacement === 'Oui';
        const reps = extractReplacementList(p);
        return isRepl && reps.length > 0
          ? `${p.isReplacement || 'Yes'} (${reps.join(', ')})`
          : p.isReplacement || '';
      },
    },
    {
      key: 'languages',
      labelFr: 'Langues (Languages)',
      labelEn: 'Languages',
      getValue: (p: Project) => (p.languages || []).join(', '),
    },
    {
      key: 'shiftType',
      labelFr: 'Quart de travail (Shift Type)',
      labelEn: 'Shift Type',
      getValue: (p: Project) => p.shiftType || '',
    },
    {
      key: 'equipmentProvided',
      labelFr: 'Équipement fourni (Equipment Provided)',
      labelEn: 'Equipment Provided',
      getValue: (p: Project) => p.equipmentProvided || '',
    },
    {
      key: 'equipmentStatus',
      labelFr: 'Statut équipement (Equipment Status)',
      labelEn: 'Equipment Status',
      getValue: (p: Project) => p.equipmentStatus || '',
    },
    {
      key: 'equipmentCondition',
      labelFr: 'État équipement (Equipment Condition)',
      labelEn: 'Equipment Condition',
      getValue: (p: Project) => p.equipmentCondition || '',
    },
    {
      key: 'comments',
      labelFr: 'Commentaires (Comments)',
      labelEn: 'Comments',
      getValue: (p: Project) => p.comments || '',
    },
  ];

  const [isPdfColumnModalOpen, setIsPdfColumnModalOpen] = useState(false);
  const [selectedPdfColumns, setSelectedPdfColumns] = useState<string[]>(() =>
    pdfColumnDefinitions.map(col => col.key)
  );

  const togglePdfColumn = (key: string) => {
    setSelectedPdfColumns(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  // Project Modal State
  const [viewingProject, setViewingProject] = useState<Project | null>(null);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Project>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initialFormState: Partial<Project> = {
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

  const handleLanguageToggle = (lang: string) => {
    const current = formData.languages || [];
    if (current.includes(lang)) {
      setFormData({ ...formData, languages: current.filter(l => l !== lang) });
    } else {
      setFormData({ ...formData, languages: [...current, lang] });
    }
  };

  const handleDayOffToggle = (day: string) => {
    let current = formData.dayOff || [];
    if (typeof current === 'string') current = [current];
    
    if (current.includes(day)) {
      setFormData({ ...formData, dayOff: current.filter(d => d !== day) });
    } else {
      setFormData({ ...formData, dayOff: [...current, day] });
    }
  };

  const requestAction = (action: 'add' | 'edit' | 'delete', project: Project | null = null) => {
    setPinAction(action);
    setPinTargetProject(project);
    setEnteredPin('');
    setPinError('');
    setIsPinModalOpen(true);
  };

  const generatePDF = async () => {
    const doc = new jsPDF('landscape');
    const pdfWidth = doc.internal.pageSize.getWidth();

    let headerImgData: string | null = null;
    try {
      headerImgData = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0);
              resolve(canvas.toDataURL('image/png'));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = '/header.png';
      });
    } catch {
      headerImgData = null;
    }

    let headerRatio = 109 / 806;
    if (headerImgData) {
      try {
        const props = doc.getImageProperties(headerImgData);
        if (props && props.width > 0 && props.height > 0) {
          headerRatio = props.height / props.width;
        }
      } catch {
        // keep default ratio 109 / 806
      }
    }

    const maxBannerWidth = pdfWidth - 20;
    const maxBannerHeight = 26;
    let bannerWidth = maxBannerWidth;
    let bannerHeight = bannerWidth * headerRatio;
    if (bannerHeight > maxBannerHeight) {
      bannerHeight = maxBannerHeight;
      bannerWidth = bannerHeight / headerRatio;
    }
    const bannerX = (pdfWidth - bannerWidth) / 2;
    const bannerY = 6;

    const drawProjectPageHeader = () => {
      if (!headerImgData) return;
      doc.addImage(headerImgData, 'PNG', bannerX, bannerY, bannerWidth, bannerHeight);
      const barY = bannerY + bannerHeight + 1.2;
      const fullBarW = pdfWidth - 20;
      const blueW = fullBarW * 0.65;
      doc.setFillColor(17, 1, 149);
      doc.rect(10, barY, blueW, 1.2, 'F');
      doc.setFillColor(252, 153, 5);
      doc.rect(10 + blueW, barY, fullBarW - blueW, 1.2, 'F');
    };

    let startY = 22;
    if (headerImgData) {
      drawProjectPageHeader();
      startY = bannerY + bannerHeight + 8;
    }

    doc.setFontSize(14);
    doc.setTextColor(17, 1, 149);
    doc.text(isFr ? 'Annuaire des Projets' : 'Project Directory', 10, startY);

    const activeColumns = pdfColumnDefinitions.filter(col => selectedPdfColumns.includes(col.key));
    const columnsToExport = activeColumns.length > 0 ? activeColumns : pdfColumnDefinitions;

    const tableData = filteredAndSortedProjects.map(p =>
      columnsToExport.map(col => col.getValue(p, isFr))
    );

    const dynamicFontSize = columnsToExport.length <= 7 ? 8.5 : columnsToExport.length <= 12 ? 7.5 : 6;
    const dynamicCellPadding = columnsToExport.length <= 7 ? 2.2 : columnsToExport.length <= 12 ? 1.5 : 1;

    autoTable(doc, {
      startY: startY + 5,
      head: [columnsToExport.map(col => (isFr ? col.labelFr : col.labelEn))],
      body: tableData,
      styles: { fontSize: dynamicFontSize, cellPadding: dynamicCellPadding },
      headStyles: { fillColor: [17, 1, 149], fontSize: dynamicFontSize },
      margin: { top: headerImgData ? Math.ceil(bannerY + bannerHeight + 6) : 20, left: 5, right: 5 },
      didDrawPage: (data) => {
        if (data.pageNumber > 1 && headerImgData) {
          drawProjectPageHeader();
        }
      }
    });

    doc.save('projects.pdf');
  };

  const verifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setPinLoading(true);
    try {
      const userDoc = await projectCredentialsService.verifyPin(enteredPin);

      if (!userDoc) {
        setPinError('Code PIN invalide');
        setPinLoading(false);
        return;
      }

      const userRole = userDoc.role || 'Admin';
      if ((userRole === 'member' || userRole === 'Member' || userRole === 'admin - 1') && pinAction !== 'add') {
        setPinError(isFr 
          ? "Accès refusé : le rôle 'Member' ne permet que d'ajouter des projets." 
          : "Access denied: the 'Member' role only allows adding projects."
        );
        setPinLoading(false);
        return;
      }
      
      const normalizedUser = {
        nameUser: userDoc.name_user || userDoc.nameUser || userDoc.name || 'MIKE THOMPSON',
        ...userDoc
      };
      
      setVerifiedUser(normalizedUser);
      setIsPinModalOpen(false);
      
      // Proceed with action
      if (pinAction === 'add') {
        setFormData({ ...initialFormState, replacementNames: [''] });
        setEditingId(null);
        setSelectedAgentId('');
        setSelectedReplacementIds(['']);
        setIsProjectModalOpen(true);
      } else if (pinAction === 'edit' && pinTargetProject) {
        const reps = extractReplacementList(pinTargetProject);
        const schedType = getScheduleType(pinTargetProject);
        setFormData({
          ...pinTargetProject,
          scheduleType: schedType,
          productionSchedule: pinTargetProject.productionSchedule || (schedType === 'Production' ? pinTargetProject.workSchedule : ''),
          trainingSchedule: pinTargetProject.trainingSchedule || (schedType === 'Training' ? pinTargetProject.workSchedule : ''),
          replacementNames: reps.length > 0 ? reps : ['']
        });
        setEditingId(pinTargetProject.id!);

        // Charger les IDs existants depuis project_agents
        const loadExistingLinks = async () => {
          try {
            const links = await projectAgentsService.getProjectLinks(pinTargetProject.id!);
            const agentLink = links.find(l => l.role === 'agent');
            const replacementLinks = links.filter(l => l.role === 'replacement');

            setSelectedAgentId(agentLink?.user_information_id || (pinTargetProject as any).agent_id || pinTargetProject.agentId || '');

            const maxReps = Math.max(reps.length, replacementLinks.length, 1);
            const repIds: string[] = [];
            for (let i = 0; i < maxReps; i++) {
              repIds.push(replacementLinks[i]?.user_information_id || '');
            }
            setSelectedReplacementIds(repIds);
          } catch (err) {
            console.error('Error loading existing links:', err);
            setSelectedAgentId((pinTargetProject as any).agent_id || pinTargetProject.agentId || '');
            setSelectedReplacementIds(reps.length > 0 ? reps.map(() => '') : ['']);
          }
        };
        loadExistingLinks();

        setIsProjectModalOpen(true);
      } else if (pinAction === 'delete' && pinTargetProject) {
        await executeDelete(pinTargetProject.id!, normalizedUser);
      } else if (pinAction === 'download') {
        generatePDF();
        try {
          const downloadAuthor = normalizedUser?.nameUser || normalizedUser?.name || 'Administrateur';
          const downloadRole = normalizedUser?.role || 'Admin';
          await projectHistoryService.log({
            action_type: 'export_pdf',
            action_description: `Export et téléchargement complet du tableau des projets au format PDF par ${downloadAuthor} (${downloadRole})`,
            performed_by: downloadAuthor,
            performed_at: new Date().toISOString(),
          });
        } catch (err) {
          console.error('Error logging download to history:', err);
        }
      }
    } catch (err: any) {
      setPinError(getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.PIN_VERIFY_ERROR : 'Verification error'));
    } finally {
      setPinLoading(false);
    }
  };

  const executeDelete = async (id: string, user: any) => {
    if (user?.role === 'member' || user?.role === 'Member' || user?.role === 'admin - 1') {
      alert(isFr ? "Action refusée pour le rôle 'Member'." : "Action denied for role 'Member'.");
      return;
    }
    try {
      const targetProject = pinTargetProject || projects.find(p => p.id === id) || { id };
      const deleteDetails = formatProjectDeletionDetails(targetProject as any);
      await projectService.deleteProject(id);
      await logHistoryEntry('EFFACER NOUVEL LIGNE', deleteDetails, user, {
        projectId: id,
        previousState: targetProject
      });
      fetchProjects();
    } catch (err: any) {
      alert(getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.DELETE : "Erreur lors de la suppression."));
    }
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId && (verifiedUser?.role === 'member' || verifiedUser?.role === 'Member' || verifiedUser?.role === 'admin - 1')) {
      alert(isFr ? "Modification refusée pour le rôle 'Member'." : "Modification denied for role 'Member'.");
      setIsProjectModalOpen(false);
      return;
    }

    // VALIDATION : agent obligatoire
    if (!selectedAgentId) {
      alert(isFr 
        ? "Veuillez sélectionner un agent dans la liste des employés." 
        : "Please select an agent from the employee list.");
      return;
    }

    setIsSubmitting(true);
    try {
      const isRepl = formData.isReplacement === 'Yes' || formData.isReplacement === 'Oui';
      const repList = isRepl
        ? (Array.isArray(formData.replacementNames) 
            ? formData.replacementNames.map(s => s.trim()).filter(Boolean)
            : extractReplacementList(formData as any))
        : [];
      const repIds = isRepl ? selectedReplacementIds.filter(id => Boolean(id)) : [];
      const repName = repList.join(', ');

      const isEmpActive = formData.employmentStatus === 'Active' || formData.employmentStatus === 'Actif';
      const activeSchedType = formData.scheduleType || 'Production';
      const activeSchedValue = (activeSchedType === 'Training' ? formData.trainingSchedule : formData.productionSchedule) || '';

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

      let projectId: string;

      if (editingId) {
        const originalProject = projects.find(p => p.id === editingId) || pinTargetProject;
        const diffDetails = computeProjectDiff(originalProject, cleanedFormData);
        
        await projectService.updateProject(editingId, cleanedFormData);
        projectId = editingId;

        await logHistoryEntry('MODIFIER', diffDetails, verifiedUser, {
          projectId: editingId,
          previousState: originalProject,
          newState: cleanedFormData
        });
      } else {
        const created = await projectService.createProject(cleanedFormData);
        projectId = created.id!;

        const createDetails = formatProjectCreationDetails(cleanedFormData);
        await logHistoryEntry('AJOUTER NOUVEL LIGNE', createDetails, verifiedUser, {
          projectId: created.id,
          newState: cleanedFormData
        });
      }

      // SYNCHRONISER project_agents
      try {
        await projectAgentsService.syncProjectLinks(
          projectId,
          selectedAgentId,
          repIds
        );
      } catch (err) {
        console.error('Error syncing project_agents:', err);
        alert(isFr 
          ? "Le projet a été sauvegardé mais la liaison employé a échoué. Veuillez réessayer."
          : "Project saved but employee linking failed. Please retry.");
      }

      setIsProjectModalOpen(false);
      setSelectedAgentId('');
      setSelectedReplacementIds(['']);
      fetchProjects();
    } catch (error: any) {
      alert(getUserFriendlyErrorMessage(error, isFr ? MESSAGES.ERROR.SAVE : 'Erreur lors de la sauvegarde.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchProjects();
  }, []);

  // Realtime Supabase updates
  useEffect(() => {
    const channel = supabase
      .channel('projects-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        () => {
          fetchProjects();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_agents' },
        () => {
          fetchProjectAgentsMap();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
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
      const fetched = await projectService.getAllProjects();
      setProjects(fetched);
    } catch (error) {
      console.error('Error fetching projects from Supabase:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (searchQuery && filteredAndSortedProjects.length > 0) {
      setSelectedCell({ rowIdx: 0, colIdx: 0 });
    }
  }, [searchQuery]);

  const handleNextMatch = () => {
    navigateMatch('next');
  };

  const handlePrevMatch = () => {
    navigateMatch('prev');
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    return (
      <button 
        onClick={() => handleSort(field)}
        className={`inline-flex items-center gap-1 ml-1 p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors ${sortField === field ? 'text-[#FC9905]' : 'text-gray-400'}`}
      >
        <ArrowUpDown className="w-3.5 h-3.5" />
      </button>
    );
  };

  const filteredAndSortedProjects = projects
    .filter(p => {
      const q = (searchQuery || '').trim().toLowerCase();
      
      let matchesSearch = true;
      if (q) {
        // 1. Company Name
        const companyStr = String(p.companyName || p.company_name || '').toLowerCase();
        
        // 2. Username / Client Account (and other username aliases)
        const usernameValues: string[] = [
          p.clientAccount,
          p.client_account,
          (p as any).username,
          (p as any).user_name,
          (p as any).user_name_on_project,
          (p as any).userName,
          (p as any).clientRole,
        ].filter(Boolean).map(v => String(v).trim().toLowerCase());

        // 3. Agent names (initial agent, replaced agent, replacement agent(s), current agent)
        const initialAgent = String(p.agentName || p.agent_name || '').trim().toLowerCase();
        const currentAgent = String(getCurrentAgent(p) || '').trim().toLowerCase();
        const repNameStr = String(p.replacementName || p.remplacantName || p.replacement_name || p.remplacant_name || '').trim().toLowerCase();
        const repList = extractReplacementList(p).map(s => String(s).trim().toLowerCase());
        const rawRepNamesArray = (
          Array.isArray(p.replacementNames) 
            ? p.replacementNames 
            : Array.isArray((p as any).replacement_names) 
            ? (p as any).replacement_names 
            : []
        ).map(s => String(s).trim().toLowerCase());

        const agentValues: string[] = [
          initialAgent,
          currentAgent,
          repNameStr,
          ...repList,
          ...rawRepNamesArray,
        ].filter(Boolean);

        const matchesCompany = companyStr.includes(q);
        const matchesUsername = usernameValues.some(u => u.includes(q));
        const matchesAgent = agentValues.some(a => a.includes(q));

        // Multi-word matching (e.g. searching "Jean Pierre")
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
    })
    .sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];
      
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortOrder === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      if (typeof aVal === 'boolean' && typeof bVal === 'boolean') {
        return sortOrder === 'asc' ? (aVal === bVal ? 0 : aVal ? -1 : 1) : (aVal === bVal ? 0 : aVal ? 1 : -1);
      }
      return 0;
    });

  // Keyboard Arrow Navigation between cells (step-by-step up, down, left, right)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }
      if (isPinModalOpen || isProjectModalOpen || viewingCellModal) {
        return;
      }

      if (!selectedCell) return;

      const { rowIdx, colIdx } = selectedCell;
      const maxRows = filteredAndSortedProjects.length;
      const maxCols = TABLE_COLUMNS.length + 1; // +1 for the Actions column

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const newRow = Math.max(0, rowIdx - 1);
        setSelectedCell({ rowIdx: newRow, colIdx });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const newRow = Math.min(maxRows - 1, rowIdx + 1);
        setSelectedCell({ rowIdx: newRow, colIdx });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const newCol = Math.max(0, colIdx - 1);
        setSelectedCell({ rowIdx, colIdx: newCol });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const newCol = Math.min(maxCols - 1, colIdx + 1);
        setSelectedCell({ rowIdx, colIdx: newCol });
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          if (colIdx > 0) {
            setSelectedCell({ rowIdx, colIdx: colIdx - 1 });
          } else if (rowIdx > 0) {
            setSelectedCell({ rowIdx: rowIdx - 1, colIdx: maxCols - 1 });
          }
        } else {
          if (colIdx < maxCols - 1) {
            setSelectedCell({ rowIdx, colIdx: colIdx + 1 });
          } else if (rowIdx < maxRows - 1) {
            setSelectedCell({ rowIdx: rowIdx + 1, colIdx: 0 });
          }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        const project = filteredAndSortedProjects[rowIdx];
        if (project) {
          e.preventDefault();
          if (colIdx === TABLE_COLUMNS.length) {
            // Action column: open the edit modal
            requestAction('edit', project);
          } else {
            const colKey = TABLE_COLUMNS[colIdx];
            if (colKey) {
              openCellModal(project, colKey, colIdx);
            }
          }
        }
      } else if (e.key === 'Escape') {
        if (viewingCellModal) {
          setViewingCellModal(null);
        } else {
          setSelectedCell(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCell, filteredAndSortedProjects, isPinModalOpen, isProjectModalOpen, viewingCellModal]);

  // Keep selected cell smoothly in view
  useEffect(() => {
    if (selectedCell) {
      const el = document.getElementById(`cell-${selectedCell.rowIdx}-${selectedCell.colIdx}`);
      if (el && tableContainerRef.current) {
        const container = tableContainerRef.current;
        const elRect = el.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        
        // Calculate sticky columns width (Actif + Entreprise)
        // Usually it's ~310px, or ~228px if scrolled. 
        // We add some padding to be safe.
        const stickyWidth = isScrolledX ? 240 : 320;
        
        // Header height is roughly 50px
        const stickyHeaderHeight = 60;
        
        let scrollByX = 0;
        let scrollByY = 0;

        // X-axis scrolling
        if (selectedCell.colIdx >= 2) {
          if (elRect.left < containerRect.left + stickyWidth) {
            scrollByX = elRect.left - (containerRect.left + stickyWidth) - 16;
          } else if (elRect.right > containerRect.right) {
            scrollByX = elRect.right - containerRect.right + 16;
          }
        } else {
          // If moving to the sticky columns themselves, scroll all the way back
          if (container.scrollLeft > 0 && elRect.left < containerRect.left + stickyWidth) {
            scrollByX = -container.scrollLeft;
          }
        }

        // Y-axis scrolling
        if (elRect.top < containerRect.top + stickyHeaderHeight) {
          scrollByY = elRect.top - (containerRect.top + stickyHeaderHeight) - 16;
        } else if (elRect.bottom > containerRect.bottom) {
          scrollByY = elRect.bottom - containerRect.bottom + 16;
        }

        if (scrollByX !== 0 || scrollByY !== 0) {
          container.scrollBy({ left: scrollByX, top: scrollByY, behavior: 'smooth' });
        }
      }
    }
  }, [selectedCell, isScrolledX]);

  // Focus and scroll to the selected field when opening the project edit modal
  useEffect(() => {
    if (isProjectModalOpen && targetEditField) {
      const timer = setTimeout(() => {
        const fieldEl = document.getElementById(`form-field-${targetEditField}`);
        if (fieldEl) {
          fieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const inputEl = fieldEl.querySelector('input, select, textarea') as HTMLElement | null;
          if (inputEl) {
            inputEl.focus();
          }
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isProjectModalOpen, targetEditField]);

  const totalProjects = projects.length;
  const activeProjects = projects.filter(p => getProjectStatus(p) === 'Active').length;
  const inactiveProjects = projects.filter(p => getProjectStatus(p) === 'Inactive').length;
  const upcomingProjects = projects.filter(p => getProjectStatus(p) === 'Upcoming').length;
  const terminatedProjects = projects.filter(p => getProjectStatus(p) === 'Terminated').length;

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0] transition-colors duration-300 pt-0">
      <Navbar />

      {/* HERO SECTION */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-[160px] pb-16 md:pt-[180px] md:pb-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-4xl"
          >
            {/* Back to Dashboard Button */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>

            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FC9905]/20 text-[#FC9905] uppercase tracking-wider">
                <Briefcase className="w-3.5 h-3.5" /> Project Directory
              </span>
              <button
                onClick={handleLockPage}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-colors border border-red-500/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer"
                title={isFr ? "Verrouiller la page" : "Lock page"}
              >
                <Lock className="w-3.5 h-3.5" /> {isFr ? "Verrouiller" : "Lock"}
              </button>
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-tight mb-6">
              {isFr ? 'Projets et Assignations' : 'Projects and Assignments'}
            </h1>
            <p className="text-lg md:text-xl text-white/90 font-light leading-relaxed mb-10">
              {isFr 
                ? "Consultez la liste de nos projets actuels, les assignations de nos agents et les détails opérationnels."
                : "View our current projects, agent assignments, and operational details."}
            </p>

            {/* Statistics Cards */}
            {!isLoading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div onClick={() => setStatusFilter('All')} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 bg-indigo-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <FolderKanban className="w-6 h-6 text-indigo-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-sm font-medium">{isFr ? "Total Projets" : "Total Projects"}</p>
                    <p className="text-3xl font-bold text-white leading-tight">{totalProjects}</p>
                  </div>
                </div>

                <div onClick={() => setStatusFilter('Active')} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 bg-emerald-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-emerald-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-sm font-medium">{isFr ? "Projets Actifs" : "Active Projects"}</p>
                    <p className="text-3xl font-bold text-white leading-tight">{activeProjects}</p>
                  </div>
                </div>

                <div onClick={() => setStatusFilter('Inactive')} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 bg-rose-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <XCircle className="w-6 h-6 text-rose-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-sm font-medium">{isFr ? "Projets Inactifs" : "Inactive Projects"}</p>
                    <p className="text-3xl font-bold text-white leading-tight">{inactiveProjects}</p>
                  </div>
                </div>

                <div onClick={() => setStatusFilter('Upcoming')} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 bg-yellow-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Calendar className="w-6 h-6 text-yellow-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-sm font-medium">{isFr ? "Projets à venir" : "Upcoming Projects"}</p>
                    <p className="text-3xl font-bold text-white leading-tight">{upcomingProjects}</p>
                  </div>
                </div>

                <div onClick={() => setStatusFilter('Terminated')} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 bg-slate-500/30 rounded-xl flex items-center justify-center shrink-0">
                    <Archive className="w-6 h-6 text-slate-100" />
                  </div>
                  <div>
                    <p className="text-white/70 text-sm font-medium">{isFr ? "Projets Terminés" : "Terminated Projects"}</p>
                    <p className="text-3xl font-bold text-white leading-tight">{terminatedProjects}</p>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {/* CONTENT SECTION */}
      <section className="py-12 md:py-20">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Controls */}
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <button onClick={() => requestAction('add')} className="flex items-center gap-2 bg-[#110195] text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-blue-800 transition-colors shadow-sm">
              <Plus className="w-5 h-5" />
              <span>{isFr ? 'Nouveau' : 'New'}</span>
            </button>
            <Link 
              to="/project/settings" 
              className="flex items-center gap-2 bg-[#FC9905] text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-orange-600 transition-colors shadow-sm"
              title={isFr ? "Paramètres & Administration" : "Settings & Administration"}
            >
              <Settings className="w-5 h-5" />
              <span>{isFr ? 'Paramètres' : 'Settings'}</span>
            </Link>
            <div className="relative flex-1 max-w-md">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    navigateMatch(e.key === 'ArrowDown' ? 'next' : 'prev');
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    navigateMatch(e.shiftKey ? 'prev' : 'next');
                  }
                }}
                placeholder={isFr ? "Rechercher une entreprise, un compte, un agent..." : "Search company, account, agent..."}
                className="w-full pl-10 pr-36 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
              />
              {searchQuery && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md border border-gray-200 dark:border-gray-700">
                    {matchStats.total > 0 ? `${matchStats.current || 1}/${matchStats.total}` : (isFr ? '0 résultat' : '0 results')}
                  </span>
                  {matchStats.total > 0 && (
                    <div className="flex flex-col border-l border-gray-200 dark:border-gray-700 pl-1">
                      <button 
                        type="button"
                        onClick={handlePrevMatch} 
                        className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                        title={isFr ? "Précédent (Flèche Haut)" : "Previous (Up Arrow)"}
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                      <button 
                        type="button"
                        onClick={handleNextMatch} 
                        className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                        title={isFr ? "Suivant (Flèche Bas)" : "Next (Down Arrow)"}
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-0.5" />
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer"
                    title={isFr ? "Effacer la recherche" : "Clear search"}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="flex-1 md:w-64">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none cursor-pointer shadow-sm"
                >
                  <option value="All">{isFr ? 'Tous les statuts' : 'All Statuses'}</option>
                  <option value="Active">{isFr ? 'Actif' : 'Active'}</option>
                  <option value="Inactive">{isFr ? 'Inactif' : 'Inactive'}</option>
                  <option value="Upcoming">{isFr ? 'À venir' : 'Upcoming'}</option>
                  <option value="Terminated">{isFr ? 'Terminé' : 'Terminated'}</option>
                </select>
              </div>
              <button
                onClick={() => {
                  setIsPdfColumnModalOpen(true);
                }}
                className="p-3 bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors shadow-sm text-gray-700 dark:text-gray-200 flex-shrink-0 flex items-center justify-center cursor-pointer"
                title={isFr ? "Choisir les colonnes et télécharger en PDF" : "Select columns and download PDF"}
              >
                <Download className="w-5 h-5" />
              </button>
            </div>
            
            {(searchQuery || statusFilter !== 'All') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                }}
                className="px-4 py-3 flex items-center justify-center gap-2 text-red-500 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                title={isFr ? "Réinitialiser les filtres" : "Reset filters"}
              >
                <FilterX className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
            {/* Keyboard & Selection status indicator banner */}
            <div className="px-4 py-2.5 bg-gray-50 dark:bg-[#0B0F19] border-b border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between text-xs text-gray-500 dark:text-gray-400 gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-[#FC9905]">
                  <ArrowUp className="w-3 h-3" />
                  <ArrowDown className="w-3 h-3" />
                  <ArrowLeft className="w-3 h-3" />
                  <ArrowRight className="w-3 h-3" />
                </span>
                <span>
                  {isFr 
                    ? "Cliquez pour sélectionner, 2e clic (ou double-clic / Entrée) pour ouvrir les détails et modifier avec votre code PIN."
                    : "Click to select, 2nd click (or double-click / Enter) to view details and edit with your PIN code."}
                </span>
              </div>
              {selectedCell && (
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 font-semibold border border-amber-300 dark:border-amber-700/60">
                    {isFr ? `Ligne ${selectedCell.rowIdx + 1}, Col ${selectedCell.colIdx + 1}` : `Row ${selectedCell.rowIdx + 1}, Col ${selectedCell.colIdx + 1}`}
                  </span>
                  <button 
                    onClick={() => setSelectedCell(null)}
                    className="hover:text-red-500 underline transition-colors"
                  >
                    {isFr ? 'Désélectionner (Échap)' : 'Deselect (Esc)'}
                  </button>
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-10 h-10 animate-spin text-[#FC9905]" />
              </div>
            ) : filteredAndSortedProjects.length === 0 ? (
              <div className="text-center py-20 px-4">
                <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4 text-gray-400">
                  <Search className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  {isFr ? 'Aucun projet trouvé' : 'No projects found'}
                </h3>
                <p className="text-gray-500 dark:text-gray-400">
                  {isFr ? 'Modifiez vos filtres de recherche.' : 'Try adjusting your search filters.'}
                </p>
              </div>
            ) : (
              <div 
                ref={tableContainerRef}
                onScroll={handleTableScroll}
                tabIndex={0}
                className="overflow-auto max-h-[75vh] border border-gray-200 dark:border-gray-800 rounded-b-xl shadow-sm focus:outline-none"
              >
                <table className="w-full text-sm text-left whitespace-nowrap border-collapse">
                  <thead className="bg-gray-50 dark:bg-[#0B0F19] text-gray-700 dark:text-gray-300 sticky top-0 z-30 shadow-sm">
                    <tr>
                      {/* Sticky Header 1: Actif / Active */}
                      <th className={`py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800 sticky left-0 top-0 z-40 bg-gray-100 dark:bg-[#0B0F19] transition-all duration-300 shadow-[1px_0_0_0_rgba(229,231,235,1)] dark:shadow-[1px_0_0_0_rgba(31,41,55,1)] ${
                        isScrolledX 
                          ? 'w-[48px] min-w-[48px] max-w-[48px] px-1 text-center' 
                          : 'w-[130px] min-w-[130px] max-w-[130px] px-4'
                      }`}>
                        {isScrolledX ? (
                          <div className="flex items-center justify-center" title="Status">
                            <span className="w-2.5 h-2.5 rounded-full bg-gray-400 ring-2 ring-gray-200 dark:ring-gray-700"></span>
                          </div>
                        ) : (
                          <span className="flex items-center gap-1">
                            Status <SortIcon field="isActive" />
                          </span>
                        )}
                      </th>

                      {/* Sticky Header 2: Entreprise / Company */}
                      <th className={`px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800 sticky top-0 z-40 bg-gray-100 dark:bg-[#0B0F19] transition-all duration-300 w-[180px] min-w-[180px] max-w-[180px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] dark:shadow-[3px_0_6px_-2px_rgba(0,0,0,0.5)] ${
                        isScrolledX ? 'left-[48px]' : 'left-[130px]'
                      }`}>
                        Company <SortIcon field="companyName" />
                      </th>

                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Username</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">
                        Agent <SortIcon field="agentName" />
                      </th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Schedule</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Day Off</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Hours</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Type</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Employment Status</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">
                        Start Date <SortIcon field="startDate" />
                      </th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">
                        End Date <SortIcon field="endDate" />
                      </th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Training</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Replacement</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Languages</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Shift Type</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Equipment Provided</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Equipment Status</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800">Equipment Condition</th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800 min-w-[220px] max-w-[280px]">
                        Comments
                      </th>
                      <th className="px-4 py-4 font-bold tracking-wide uppercase text-xs border border-gray-200 dark:border-gray-800 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredAndSortedProjects.map((project, idx) => {
                      const rowKey = project.id || `proj-${idx}`;
                      const projectStatus = getProjectStatus(project);
                      const isTerminated = projectStatus === 'Terminated';
                      const isUpcoming = projectStatus === 'Upcoming';
                      const isInactive = projectStatus === 'Inactive';
                      const isActive = projectStatus === 'Active';

                      return (
                        <tr 
                          key={rowKey} 
                          className={`group transition-all duration-300 relative hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_4px_12px_rgba(0,0,0,0.5)] hover:z-20 ${
                            isTerminated 
                              ? 'bg-[#FEE2E2] dark:bg-[#3B1115] hover:bg-[#FECACA] dark:hover:bg-[#4C171C]' 
                              : isUpcoming
                                ? 'bg-[#FEF3C7] dark:bg-[#382606] hover:bg-[#FDE68A] dark:hover:bg-[#493208]'
                                : 'bg-white dark:bg-[#0f172a] hover:bg-gray-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {/* 0. Sticky Column: Status */}
                          <td 
                            id={`cell-${idx}-0`}
                            onClick={() => handleCellClick(idx, 0, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 0, project)}
                            className={`py-4 border border-gray-200 dark:border-gray-800 sticky left-0 z-20 cursor-pointer select-text transition-all duration-300 shadow-[1px_0_0_0_rgba(229,231,235,1)] dark:shadow-[1px_0_0_0_rgba(31,41,55,1)] ${
                              isScrolledX 
                                ? 'w-[48px] min-w-[48px] max-w-[48px] px-1 text-center' 
                                : 'w-[130px] min-w-[130px] max-w-[130px] px-4'
                            } ${
                              isCellSelected(idx, 0)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-[#FEF3C7] dark:bg-[#2A1E0E] font-medium'
                                : isTerminated
                                  ? 'bg-[#FEE2E2] dark:bg-[#3B1115] group-hover:bg-[#FECACA] dark:group-hover:bg-[#4C171C]'
                                  : isUpcoming
                                    ? 'bg-[#FEF3C7] dark:bg-[#382606] group-hover:bg-[#FDE68A] dark:group-hover:bg-[#493208]'
                                    : 'bg-white dark:bg-[#0f172a] group-hover:bg-gray-50 dark:group-hover:bg-slate-800'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {isScrolledX ? (
                              <div className="flex items-center justify-center">
                                <span className={`w-3 h-3 rounded-full inline-block ${
                                  isTerminated
                                    ? 'bg-rose-600 ring-2 ring-rose-300 dark:ring-rose-700'
                                    : isUpcoming
                                      ? 'bg-yellow-500 ring-2 ring-yellow-300 dark:ring-yellow-700'
                                      : isActive 
                                        ? 'bg-emerald-500 ring-2 ring-emerald-300 dark:ring-emerald-700' 
                                        : 'bg-red-500 ring-2 ring-red-300 dark:ring-red-700'
                                }`} />
                              </div>
                            ) : (
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                                isTerminated
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800'
                                  : isUpcoming
                                    ? 'bg-yellow-100 text-amber-800 border border-amber-300 dark:bg-yellow-500/30 dark:text-amber-300 dark:border-yellow-500/40'
                                    : isActive 
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20' 
                                      : 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${
                                  isTerminated
                                    ? 'bg-rose-600'
                                    : isUpcoming
                                      ? 'bg-yellow-500'
                                      : isActive
                                        ? 'bg-emerald-500'
                                        : 'bg-red-500'
                                }`}></span>
                                {isTerminated
                                  ? (isFr ? 'Terminé' : 'Terminated')
                                  : isUpcoming
                                    ? (isFr ? 'À venir' : 'Upcoming')
                                    : isActive
                                      ? (isFr ? 'Actif' : 'Active')
                                      : (isFr ? 'Inactif' : 'Inactive')}
                              </span>
                            )}
                          </td>

                          {/* 1. Sticky Column: Entreprise / Company */}
                          <td 
                            id={`cell-${idx}-1`}
                            onClick={() => handleCellClick(idx, 1, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 1, project)}
                            className={`px-4 py-4 font-semibold text-gray-900 dark:text-white border border-gray-200 dark:border-gray-800 sticky z-20 w-[180px] min-w-[180px] max-w-[180px] truncate cursor-pointer select-text transition-all duration-300 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.15)] dark:shadow-[3px_0_6px_-2px_rgba(0,0,0,0.5)] ${
                              isScrolledX ? 'left-[48px]' : 'left-[130px]'
                            } ${
                              isCellSelected(idx, 1)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-[#FEF3C7] dark:bg-[#2A1E0E]'
                                : isTerminated
                                  ? 'bg-[#FEE2E2] dark:bg-[#3B1115] group-hover:bg-[#FECACA] dark:group-hover:bg-[#4C171C]'
                                  : isUpcoming
                                    ? 'bg-[#FEF3C7] dark:bg-[#382606] group-hover:bg-[#FDE68A] dark:group-hover:bg-[#493208]'
                                    : 'bg-white dark:bg-[#0f172a] group-hover:bg-gray-50 dark:group-hover:bg-slate-800'
                            }`}
                            title={isFr ? `${project.companyName} (Double-clic pour ouvrir & modifier)` : `${project.companyName} (Double-click to open & edit)`}
                          >
                            <HighlightMatch text={project.companyName} query={searchQuery} />
                          </td>

                          {/* 2. Compte / Account */}
                          <td 
                            id={`cell-${idx}-2`}
                            onClick={() => handleCellClick(idx, 2, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 2, project)}
                            className={`px-4 py-4 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 2)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            <HighlightMatch text={project.clientAccount || (project as any).username || (project as any).user_name || (project as any).user_name_on_project} query={searchQuery} />
                          </td>

                          {/* 3. Agent */}
                          <td 
                            id={`cell-${idx}-3`}
                            onClick={() => handleCellClick(idx, 3, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 3, project)}
                            className={`px-4 py-4 font-medium text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 3)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-semibold'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {(() => {
                              const mainAgentId = (project as any).agent_id || project.agentId || resolveEmployeeId(project.id, project.agentName || '', 'agent');
                              const repList = extractReplacementList(project);

                              return (
                                <div className="flex flex-col min-w-0">
                                  {/* Main / Initial Agent */}
                                  <div>
                                    {mainAgentId ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenEmployee(mainAgentId);
                                        }}
                                        className={`text-left font-semibold text-[#110195] dark:text-blue-400 hover:text-[#FC9905] dark:hover:text-[#FC9905] hover:underline transition-colors cursor-pointer truncate max-w-full ${
                                          repList.length > 0 ? 'text-xs text-red-500 dark:text-red-400 font-medium leading-tight' : 'text-sm font-medium'
                                        }`}
                                        title={repList.length > 0 ? `Agent initial: ${project.agentName}` : `Voir la fiche employé de ${project.agentName}`}
                                      >
                                        <HighlightMatch text={project.agentName} query={searchQuery} />
                                      </button>
                                    ) : (
                                      <span className={`truncate block ${repList.length > 0 ? 'text-xs text-red-500 dark:text-red-400 font-medium leading-tight' : 'font-medium'}`}>
                                        <HighlightMatch text={project.agentName} query={searchQuery} />
                                      </span>
                                    )}
                                  </div>

                                  {/* Replacements in Agent cell */}
                                  {repList.map((rep, rIdx, arr) => {
                                    const isLatest = rIdx === arr.length - 1;
                                    const repUserId = resolveEmployeeId(project.id, rep, 'replacement');

                                    return (
                                      <div key={rIdx} className="mt-0.5">
                                        {repUserId ? (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleOpenEmployee(repUserId);
                                            }}
                                            className={`text-left font-semibold text-[#110195] dark:text-blue-400 hover:text-[#FC9905] dark:hover:text-[#FC9905] hover:underline transition-colors cursor-pointer truncate max-w-full ${
                                              isLatest
                                                ? "text-sm font-semibold leading-snug"
                                                : "text-xs text-red-500 dark:text-red-400 font-medium leading-tight"
                                            }`}
                                            title={`Remplaçant ${rIdx + 1}: ${rep} - Voir la fiche employé`}
                                          >
                                            <HighlightMatch text={rep} query={searchQuery} />
                                          </button>
                                        ) : (
                                          <span
                                            className={
                                              isLatest
                                                ? "text-sm text-gray-600 dark:text-gray-300 font-semibold leading-snug truncate block"
                                                : "text-xs text-red-500 dark:text-red-400 font-medium leading-tight truncate block"
                                            }
                                            title={`Remplaçant ${rIdx + 1}: ${rep}${isLatest ? ' (Actuel)' : ' (Remplacé)'}`}
                                          >
                                            <HighlightMatch text={rep} query={searchQuery} />
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </td>

                          {/* 4. Horaire / Schedule */}
                          <td 
                            id={`cell-${idx}-4`}
                            onClick={() => handleCellClick(idx, 4, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 4, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 4)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            <div className="flex flex-col gap-0.5">
                              {getActiveSchedule(project) ? (
                                <>
                                  <span className={`text-[10px] uppercase font-bold tracking-wider ${
                                    getScheduleType(project) === 'Training'
                                      ? 'text-orange-500 dark:text-orange-400'
                                      : 'text-indigo-600 dark:text-indigo-400'
                                  }`}>
                                    {getScheduleType(project) === 'Training' 
                                      ? (isFr ? 'Formation' : 'Training') 
                                      : 'Production'}
                                  </span>
                                  <span className="font-semibold text-gray-900 dark:text-white">
                                    <HighlightMatch text={getActiveSchedule(project)} query={searchQuery} />
                                  </span>
                                </>
                              ) : (
                                <span className="text-gray-400 dark:text-gray-500 italic">N/A</span>
                              )}
                            </div>
                          </td>

                          {/* 5. Jour de repos / Day Off */}
                          <td 
                            id={`cell-${idx}-5`}
                            onClick={() => handleCellClick(idx, 5, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 5, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 5)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {Array.isArray(project.dayOff) ? project.dayOff.join(', ') : (project.dayOff || 'N/A')}
                          </td>

                          {/* 6. Heures / Hours */}
                          <td 
                            id={`cell-${idx}-6`}
                            onClick={() => handleCellClick(idx, 6, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 6, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 6)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.weeklyHours || 'N/A'}
                          </td>

                          {/* 7. Type */}
                          <td 
                            id={`cell-${idx}-7`}
                            onClick={() => handleCellClick(idx, 7, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 7, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 7)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.employmentType || 'N/A'}
                          </td>

                          {/* 8. Statut Emploi / Status */}
                          <td 
                            id={`cell-${idx}-8`}
                            onClick={() => handleCellClick(idx, 8, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 8, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 8)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.employmentStatus || 'N/A'}
                          </td>

                          {/* 9. Date de début / Start Date */}
                          <td 
                            id={`cell-${idx}-9`}
                            onClick={() => handleCellClick(idx, 9, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 9, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 9)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.startDate || 'N/A'}
                          </td>

                          {/* 10. Date de fin / End Date */}
                          <td 
                            id={`cell-${idx}-10`}
                            onClick={() => handleCellClick(idx, 10, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 10, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 10)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.endDate || 'N/A'}
                          </td>

                          {/* 11. Formation / Training */}
                          <td 
                            id={`cell-${idx}-11`}
                            onClick={() => handleCellClick(idx, 11, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 11, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 11)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.trainingDuration || 'N/A'}
                          </td>

                          {/* 12. Remplacement / Replacement */}
                          <td 
                            id={`cell-${idx}-12`}
                            onClick={() => handleCellClick(idx, 12, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 12, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 12)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.isReplacement === 'Yes' || project.isReplacement === 'Oui' || extractReplacementList(project).length > 0 ? (
                              <div className="flex flex-col">
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  {isFr ? 'Oui' : 'Yes'}
                                </span>
                                {(() => {
                                  const repList = extractReplacementList(project);
                                  if (repList.length === 0 && !project.replacementName && !project.remplacantName) return null;
                                  const namesToRender = repList.length > 0 ? repList : [project.replacementName || project.remplacantName || ''];

                                  return (
                                    <div className="flex flex-wrap gap-1 mt-1 max-w-[180px]">
                                      {namesToRender.map((repName, rIdx) => (
                                        <ReplacementNameButton
                                          key={rIdx}
                                          name={repName}
                                          projectId={project.id}
                                          replacementMap={replacementMap}
                                          resolveEmployeeId={resolveEmployeeId}
                                          onOpen={handleOpenEmployee}
                                          searchQuery={searchQuery}
                                        />
                                      ))}
                                    </div>
                                  );
                                })()}
                              </div>
                            ) : (
                              <span className="text-gray-500 dark:text-gray-400">{isFr ? 'Non' : 'No'}</span>
                            )}
                          </td>

                          {/* 13. Langues / Languages */}
                          <td 
                            id={`cell-${idx}-13`}
                            onClick={() => handleCellClick(idx, 13, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 13, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 13)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {Array.isArray(project.languages) && project.languages.length > 0 ? project.languages.join(', ') : (project.languages || 'N/A')}
                          </td>

                          {/* 14. Type Shift / Shift Type */}
                          <td 
                            id={`cell-${idx}-14`}
                            onClick={() => handleCellClick(idx, 14, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 14, project)}
                            className={`px-4 py-4 font-medium text-[#FC9905] border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 14)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.shiftType || 'N/A'}
                          </td>

                          {/* 15. Équipement Fourni / Eq. Provided */}
                          <td 
                            id={`cell-${idx}-15`}
                            onClick={() => handleCellClick(idx, 15, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 15, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 15)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.equipmentProvided || 'N/A'}
                          </td>

                          {/* 16. Statut Équipement / Eq. Status */}
                          <td 
                            id={`cell-${idx}-16`}
                            onClick={() => handleCellClick(idx, 16, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 16, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 16)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.equipmentStatus || 'N/A'}
                          </td>

                          {/* 17. Condition Équipement / Eq. Cond */}
                          <td 
                            id={`cell-${idx}-17`}
                            onClick={() => handleCellClick(idx, 17, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 17, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text ${
                              isCellSelected(idx, 17)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.equipmentCondition || 'N/A'}
                          </td>

                          {/* 18. Commentaires / Comments */}
                          <td 
                            id={`cell-${idx}-18`}
                            onClick={() => handleCellClick(idx, 18, project)}
                            onDoubleClick={() => handleCellDoubleClick(idx, 18, project)}
                            className={`px-4 py-4 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800 transition-colors cursor-pointer select-text min-w-[220px] max-w-[280px] ${
                              isCellSelected(idx, 18)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 font-medium'
                                : 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                            }`}
                            title={isFr ? "Cliquer pour sélectionner (2e clic ou Entrée pour ouvrir les détails & modifier)" : "Click to select (2nd click or Enter to view details & edit)"}
                          >
                            {project.comments && project.comments.trim().length > 0 ? (
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate max-w-[200px] block" title={project.comments}>
                                  {project.comments}
                                </span>
                                {isCellSelected(idx, 18) ? (
                                  <span className="shrink-0 text-[10px] bg-[#FC9905] text-white px-1.5 py-0.5 rounded font-semibold flex items-center gap-0.5 animate-pulse shadow-sm">
                                    <Maximize2 className="w-2.5 h-2.5" /> {isFr ? 'Ouvrir' : 'Open'}
                                  </span>
                                ) : (
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openCellModal(project, 'comments', 18);
                                    }}
                                    className="shrink-0 text-gray-400 hover:text-[#FC9905] p-0.5 rounded transition-colors"
                                    title={isFr ? 'Agrandir le commentaire' : 'Expand comment'}
                                  >
                                    <Maximize2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-400 dark:text-gray-500 italic text-xs">N/A</span>
                            )}
                          </td>

                          {/* 19. Actions */}
                          <td
                            id={`cell-${idx}-19`}
                            className={`px-4 py-4 border border-gray-200 dark:border-gray-800 text-right ${
                              isCellSelected(idx, 19)
                                ? 'ring-2 ring-inset ring-[#FC9905] bg-amber-50 dark:bg-amber-950/80'
                                : isTerminated
                                  ? 'bg-red-100/90 dark:bg-red-950/60 group-hover:bg-red-200/50 dark:group-hover:bg-red-900/50'
                                  : isUpcoming
                                    ? 'bg-amber-100/90 dark:bg-amber-950/60 group-hover:bg-amber-200/50 dark:group-hover:bg-amber-900/50'
                                    : 'bg-white dark:bg-[#0f172a] group-hover:bg-gray-50 dark:group-hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-end gap-2 relative z-20">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewingProject(project);
                                }}
                                className="p-1.5 text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg dark:text-blue-400 dark:bg-blue-950/50 dark:border-blue-800 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                                title={isFr ? "Voir les détails du projet" : "View project details"}
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); requestAction('edit', project); }} className="p-1 text-blue-600 hover:bg-blue-50 rounded-lg dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors" title="Modifier">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); requestAction('delete', project); }} className="p-1 text-red-600 hover:bg-red-50 rounded-lg dark:text-red-400 dark:hover:bg-red-900/30 transition-colors" title="Supprimer">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      

      {/* PDF Column Selection Modal */}
      {isPdfColumnModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-gray-100 dark:border-gray-800 overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-[#110195] to-[#1e149e] text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-[#FC9905]">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                    {isFr ? 'Colonnes à inclure dans le PDF' : 'Select Columns for PDF Export'}
                  </h3>
                  <p className="text-xs text-white/80">
                    {isFr
                      ? `${selectedPdfColumns.length} sur ${pdfColumnDefinitions.length} colonnes sélectionnées`
                      : `${selectedPdfColumns.length} of ${pdfColumnDefinitions.length} columns selected`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPdfColumnModalOpen(false)}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Selection Toolbar */}
            <div className="px-6 py-3 bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                {isFr ? 'Cochez les colonnes qui apparaîtront dans le document PDF :' : 'Check the columns that will appear in the PDF document:'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPdfColumns(pdfColumnDefinitions.map(c => c.key))}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[#110195]/10 text-[#110195] dark:bg-blue-500/20 dark:text-blue-300 hover:bg-[#110195]/20 transition-colors cursor-pointer"
                >
                  {isFr ? 'Tout sélectionner' : 'Select All'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPdfColumns([
                      'status',
                      'companyName',
                      'clientAccount',
                      'agentName',
                      'workSchedule',
                      'dayOff',
                      'weeklyHours',
                      'employmentType',
                      'startDate',
                    ])
                  }
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[#FC9905]/15 text-[#d98200] dark:text-[#FC9905] hover:bg-[#FC9905]/25 transition-colors cursor-pointer"
                >
                  {isFr ? 'Colonnes principales' : 'Essential Columns'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPdfColumns([])}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                >
                  {isFr ? 'Tout désélectionner' : 'Clear All'}
                </button>
              </div>
            </div>

            {/* Columns Grid */}
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {pdfColumnDefinitions.map((col, index) => {
                const isChecked = selectedPdfColumns.includes(col.key);
                return (
                  <label
                    key={col.key}
                    onClick={() => togglePdfColumn(col.key)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer select-none ${
                      isChecked
                        ? 'border-[#110195] bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500 shadow-2xs'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/60 hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                        isChecked
                          ? 'bg-[#110195] border-[#110195] text-white'
                          : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold text-gray-900 dark:text-white block truncate">
                        {index + 1}. {isFr ? col.labelFr : col.labelEn}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsPdfColumnModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                {isFr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={selectedPdfColumns.length === 0}
                onClick={() => {
                  if (selectedPdfColumns.length === 0) return;
                  setIsPdfColumnModalOpen(false);
                  setPinAction('download');
                  setPinTargetProject(null);
                  setEnteredPin('');
                  setPinError('');
                  setIsPinModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#110195] hover:bg-blue-900 text-white text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#FC9905]" />
                <span>
                  {isFr
                    ? `Télécharger le PDF (${selectedPdfColumns.length} col.)`
                    : `Download PDF (${selectedPdfColumns.length} col.)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PIN Verification Modal */}
      {isPinModalOpen && (
        <ProjectPinActionModal
          action={pinAction || 'add'}
          isFr={isFr}
          redirectOnCancel={pinAction !== 'view_employee'}
          onSuccess={(user) => {
            setVerifiedUser(user);
            setIsPinModalOpen(false);

            if (pinAction === 'add') {
              setEditingId(null);
              setPinTargetProject(null);
              setIsProjectModalOpen(true);
            } else if (pinAction === 'edit' && pinTargetProject) {
              setEditingId(pinTargetProject.id);
              setIsProjectModalOpen(true);
            } else if (pinAction === 'delete' && pinTargetProject) {
              executeDelete(pinTargetProject.id!, user);
            } else if (pinAction === 'download') {
              generatePDF();
            } else if (pinAction === 'view_employee' && pendingEmployeeId) {
              const empId = pendingEmployeeId;
              setPendingEmployeeId(null);
              openEmployeeProfile(empId);
            }
          }}
          onCancel={() => {
            setIsPinModalOpen(false);
            setPendingEmployeeId(null);
          }}
        />
      )}

      {/* Project Edit / Add Modal */}
      {isProjectModalOpen && (
        <ProjectFormModal
          isOpen={isProjectModalOpen}
          onClose={() => {
            setIsProjectModalOpen(false);
            setEditingId(null);
            setPinTargetProject(null);
          }}
          onSuccess={() => {
            setIsProjectModalOpen(false);
            setEditingId(null);
            setPinTargetProject(null);
            fetchProjects();
          }}
          editingProject={editingId ? (projects.find(p => p.id === editingId) || pinTargetProject) : null}
          currentUser={verifiedUser}
        />
      )}

      {/* Universal Cell Details & PIN-Gated Edit Modal */}
      {viewingCellModal && (
        <div 
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setViewingCellModal(null);
            }
          }}
        >
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100 dark:border-gray-800 p-6 relative overflow-hidden text-left">
            {/* Top Accent line */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] to-[#FC9905]" />
            
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 mb-4 pt-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-[#FC9905] shrink-0">
                  {(() => {
                    const IconComp = getColumnIcon(viewingCellModal.colKey);
                    return <IconComp className="w-5 h-5" />;
                  })()}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <span>{getColumnLabel(viewingCellModal.colKey, isFr)}</span>
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium truncate max-w-[280px]">
                    {viewingCellModal.project.companyName} • {viewingCellModal.project.agentName}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setViewingCellModal(null)} 
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                title={isFr ? 'Fermer (Échap)' : 'Close (Esc)'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Cell Content Display Card */}
            <div className="bg-amber-50/50 dark:bg-[#0B0F19] rounded-xl p-4 border border-amber-200/80 dark:border-amber-900/40 my-3">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300 mb-2">
                <span>{isFr ? 'Valeur de la case sélectionnée :' : 'Selected cell value:'}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-950 text-amber-900 dark:text-amber-200 uppercase tracking-wider font-mono">
                  {viewingCellModal.colKey}
                </span>
              </div>
              
              <div className="max-h-[35vh] overflow-y-auto">
                {viewingCellModal.colKey === 'isActive' ? (
                  (() => {
                    const modalStatus = getProjectStatus(viewingCellModal.project);
                    const isMTerm = modalStatus === 'Terminated';
                    const isMUp = modalStatus === 'Upcoming';
                    const isMAct = modalStatus === 'Active';
                    
                    return (
                      <div className="flex items-center gap-2 py-1">
                        <span className={`w-3 h-3 rounded-full ${
                          isMTerm 
                            ? 'bg-rose-600 ring-2 ring-rose-300' 
                            : isMUp 
                              ? 'bg-yellow-500 ring-2 ring-yellow-300' 
                              : isMAct 
                                ? 'bg-emerald-500 ring-2 ring-emerald-300' 
                                : 'bg-red-500 ring-2 ring-red-300'
                        }`} />
                        <span className={`text-base font-bold ${
                          isMTerm 
                            ? 'text-rose-700 dark:text-rose-400' 
                            : isMUp 
                              ? 'text-yellow-700 dark:text-yellow-400' 
                              : isMAct 
                                ? 'text-emerald-700 dark:text-emerald-400' 
                                : 'text-red-700 dark:text-red-400'
                        }`}>
                          {isMTerm
                            ? (isFr ? 'Terminé (Projet terminé)' : 'Terminated (Project ended)')
                            : isMUp
                              ? (isFr ? 'À venir (Projet en préparation)' : 'Upcoming (Project in prep)')
                              : isMAct
                                ? (isFr ? 'Actif (Projet en cours)' : 'Active (Project running)')
                                : (isFr ? 'Inactif (Projet suspendu)' : 'Inactive (Project paused)')}
                        </span>
                      </div>
                    );
                  })()
                ) : viewingCellModal.colKey === 'languages' ? (
                  <div className="flex flex-wrap gap-1.5 py-1">
                    {Array.isArray(viewingCellModal.project.languages) && viewingCellModal.project.languages.length > 0 ? (
                      viewingCellModal.project.languages.map((l: string) => (
                        <span key={l} className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200 dark:border-indigo-800">
                          {l}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400 italic text-sm">N/A</span>
                    )}
                  </div>
                ) : viewingCellModal.colKey === 'dayOff' ? (
                  <div className="flex flex-wrap gap-1.5 py-1">
                    {Array.isArray(viewingCellModal.project.dayOff) && viewingCellModal.project.dayOff.length > 0 ? (
                      viewingCellModal.project.dayOff.map((d: string) => (
                        <span key={d} className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-xs font-semibold border border-amber-300 dark:border-amber-800">
                          {d}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{viewingCellModal.project.dayOff || 'N/A'}</span>
                    )}
                  </div>
                ) : viewingCellModal.colKey === 'agentName' ? (
                  (viewingCellModal.project.isReplacement === 'Yes' || viewingCellModal.project.isReplacement === 'Oui') && 
                  (extractReplacementList(viewingCellModal.project).length > 0) ? (
                    <div className="space-y-2 py-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400">{isFr ? 'Agent initial :' : 'Initial agent:'}</span>
                        <span className="text-xs font-semibold text-red-500 dark:text-red-400">{viewingCellModal.project.agentName}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">{isFr ? 'Remplaçant(s) :' : 'Replacement(s):'}</span>
                        <div className="flex flex-col gap-1.5">
                          {extractReplacementList(viewingCellModal.project).map((rep, idx, arr) => {
                            const isLatest = idx === arr.length - 1;
                            const repUserId = resolveEmployeeId(viewingCellModal.project.id, rep, 'replacement');
                            return (
                              <div 
                                key={idx} 
                                className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border ${
                                  isLatest 
                                    ? 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700' 
                                    : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900/40'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className={`text-xs font-bold ${isLatest ? 'text-[#FC9905]' : 'text-red-500 dark:text-red-400'}`}>
                                    #{idx + 1}
                                  </span>
                                  {repUserId ? (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEmployee(repUserId)}
                                      className={`font-semibold text-[#110195] dark:text-blue-400 hover:text-[#FC9905] dark:hover:text-[#FC9905] hover:underline transition-colors cursor-pointer text-left ${
                                        isLatest ? 'text-sm' : 'text-xs'
                                      }`}
                                      title="Voir la fiche employé"
                                    >
                                      {rep}
                                    </button>
                                  ) : (
                                    <span className={`font-semibold ${
                                      isLatest 
                                        ? 'text-sm text-gray-800 dark:text-gray-200' 
                                        : 'text-xs text-red-600 dark:text-red-400'
                                    }`}>
                                      {rep}
                                    </span>
                                  )}
                                </div>
                                <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                                  isLatest 
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' 
                                    : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                }`}>
                                  {isLatest ? (isFr ? 'Actuel' : 'Current') : (isFr ? 'Remplacé' : 'Replaced')}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-base font-bold text-gray-900 dark:text-gray-100 py-1">
                      {viewingCellModal.project.agentName || <span className="text-gray-400 italic">N/A</span>}
                    </p>
                  )
                ) : viewingCellModal.colKey === 'isReplacement' ? (
                  <div className="space-y-2 py-1">
                    <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                      viewingCellModal.project.isReplacement === 'Yes' || viewingCellModal.project.isReplacement === 'Oui'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-gray-600 dark:text-gray-400'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${viewingCellModal.project.isReplacement === 'Yes' || viewingCellModal.project.isReplacement === 'Oui' ? 'bg-amber-500' : 'bg-gray-400'}`} />
                      {viewingCellModal.project.isReplacement === 'Yes' || viewingCellModal.project.isReplacement === 'Oui' ? (isFr ? 'Oui (Remplacement actif)' : 'Yes (Active replacement)') : (isFr ? 'Non' : 'No')}
                    </span>
                    {extractReplacementList(viewingCellModal.project).length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs text-gray-500 dark:text-gray-400 block">{isFr ? 'Remplaçant(s) :' : 'Replacement(s):'}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {extractReplacementList(viewingCellModal.project).map((rep, idx) => {
                            const repUserId = resolveEmployeeId(viewingCellModal.project.id, rep, 'replacement');
                            return repUserId ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleOpenEmployee(repUserId)}
                                className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-[#110195] dark:text-[#FC9905] hover:underline text-xs font-semibold border border-amber-300 dark:border-amber-800 cursor-pointer"
                                title="Voir la fiche employé"
                              >
                                #{idx + 1} {rep}
                              </button>
                            ) : (
                              <span key={idx} className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 text-xs font-semibold border border-amber-300 dark:border-amber-800">
                                #{idx + 1} {rep}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-900 dark:text-gray-100 whitespace-pre-wrap leading-relaxed font-medium">
                    {getColumnCopyValue(viewingCellModal.colKey, viewingCellModal.project) || <span className="text-gray-400 italic">N/A</span>}
                  </p>
                )}
              </div>
            </div>

            {/* Context Summary Footer Info */}
            <div className="bg-gray-50 dark:bg-gray-900/40 rounded-xl p-3 border border-gray-200 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-400 grid grid-cols-2 gap-2 mb-4">
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-semibold">{isFr ? 'Entreprise' : 'Company'}</span>
                <span className="font-semibold text-gray-900 dark:text-white truncate block">{viewingCellModal.project.companyName}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-semibold">{isFr ? 'Agent' : 'Agent'}</span>
                <span className="font-semibold text-gray-900 dark:text-white truncate block">{viewingCellModal.project.agentName}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-semibold">{isFr ? 'Horaire' : 'Schedule'}</span>
                <span className="truncate block">
                  {getActiveSchedule(viewingCellModal.project) ? (
                    `[${getScheduleType(viewingCellModal.project) === 'Training' ? (isFr ? 'Formation' : 'Training') : 'Production'}] ${getActiveSchedule(viewingCellModal.project)}`
                  ) : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-semibold">{isFr ? 'Heures / Semaine' : 'Weekly Hours'}</span>
                <span className="truncate block">{viewingCellModal.project.weeklyHours || 'N/A'}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => {
                  const val = getColumnCopyValue(viewingCellModal.colKey, viewingCellModal.project);
                  navigator.clipboard.writeText(val || '');
                  setCopiedCellValue(true);
                  setTimeout(() => setCopiedCellValue(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-xl transition-colors"
              >
                {copiedCellValue ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">{isFr ? 'Copié !' : 'Copied!'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isFr ? 'Copier la valeur' : 'Copy value'}</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingCellModal.project;
                    const fieldKey = viewingCellModal.colKey;
                    setTargetEditField(fieldKey);
                    setViewingCellModal(null);
                    requestAction('edit', target);
                  }}
                  className="px-4 py-2 bg-[#FC9905] text-white hover:bg-orange-600 rounded-xl text-sm font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{isFr ? 'Modifier (PIN requis)' : 'Edit (PIN required)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingCellModal(null)}
                  className="px-5 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-xl text-sm font-semibold transition-colors"
                >
                  {isFr ? 'Fermer' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {viewingProject && (
        <ProjectDetailsModal
          project={viewingProject}
          onClose={() => setViewingProject(null)}
          onEdit={(proj) => requestAction('edit', proj)}
          onOpenEmployee={(empId) => {
            setViewingProject(null);
            handleOpenEmployee(empId);
          }}
          resolveEmployeeId={resolveEmployeeId}
        />
      )}
      {selectedEmployee && (
        <EmployeeDetailsModal
          user={selectedEmployee}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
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
              });
            } else if (confirmLinkModal.type === 'replacement' && confirmLinkModal.replacementIndex !== undefined) {
              const idx = confirmLinkModal.replacementIndex;
              const newIds = [...selectedReplacementIds];
              newIds[idx] = confirmLinkModal.employeeId;
              setSelectedReplacementIds(newIds);

              const currentList = Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                ? [...formData.replacementNames]
                : [''];
              currentList[idx] = confirmLinkModal.employeeName;
              const joined = currentList.filter(s => s.trim()).join(', ');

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

      {/* Flux de création d'un employé depuis le formulaire de projet */}
      {creatingEmployee && creatingEmployee.step === 'auth' && (
        <EmployeeCreateAuthModal
          isOpen={true}
          onSuccess={(adminUser) => {
            setCreatingEmployee(prev => prev ? {
              ...prev,
              authUser: adminUser,
              step: 'create',
            } : null);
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
            const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || emp.preferred_name || 'Nouvel Employé';

            if (creatingEmployee.targetType === 'agent') {
              setSelectedAgentId(emp.id);
              setFormData(prev => ({
                ...prev,
                agentName: fullName,
                agentId: emp.id,
              }));
            } else if (creatingEmployee.targetType === 'replacement' && creatingEmployee.replacementIndex !== undefined) {
              const idx = creatingEmployee.replacementIndex;
              const newIds = [...selectedReplacementIds];
              newIds[idx] = emp.id;
              setSelectedReplacementIds(newIds);

              const currentList = Array.isArray(formData.replacementNames) && formData.replacementNames.length > 0
                ? [...formData.replacementNames]
                : [''];
              currentList[idx] = fullName;
              const joined = currentList.filter(s => s.trim()).join(', ');

              setFormData(prev => ({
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
    </div>
  );
}
