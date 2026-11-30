export type ProjectStatus = 'Active' | 'Inactive' | 'Upcoming' | 'Terminated';

/**
 * Determines the single, mutually exclusive status of a project.
 * A project is strictly one of: Active, Inactive, Upcoming, or Terminated.
 */
export function getProjectStatus(project: { employmentStatus?: string; isActive?: boolean } | null | undefined): ProjectStatus {
  if (!project) return 'Inactive';

  const rawStatus = (project.employmentStatus || '').trim().toLowerCase();

  if (rawStatus === 'terminated' || rawStatus === 'terminé' || rawStatus === 'termine') {
    return 'Terminated';
  }
  if (rawStatus === 'upcoming' || rawStatus === 'à venir' || rawStatus === 'a venir') {
    return 'Upcoming';
  }
  if (rawStatus === 'inactive' || rawStatus === 'inactif') {
    return 'Inactive';
  }
  if (rawStatus === 'active' || rawStatus === 'actif') {
    return 'Active';
  }

  // Fallback for legacy database entries
  if (project.isActive === true) {
    return 'Active';
  }

  return 'Inactive';
}

/**
 * Returns localized label for project status.
 */
export function getProjectStatusLabel(status: ProjectStatus, isFr: boolean = true): string {
  switch (status) {
    case 'Active':
      return isFr ? 'Actif' : 'Active';
    case 'Inactive':
      return isFr ? 'Inactif' : 'Inactive';
    case 'Upcoming':
      return isFr ? 'À venir' : 'Upcoming';
    case 'Terminated':
      return isFr ? 'Terminé' : 'Terminated';
    default:
      return isFr ? 'Inactif' : 'Inactive';
  }
}

/**
 * Extracts replacement agent list as clean string array.
 */
export const extractReplacementList = (data?: { 
  replacementNames?: string[]; 
  replacementName?: string; 
  remplacantName?: string; 
  replacement_names?: string[] | string;
  replacement_name?: string;
  remplacant_name?: string;
} | null): string[] => {
  if (!data) return [];
  let rawList = data.replacementNames || data.replacement_names;
  if (typeof rawList === 'string') {
    try {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed)) rawList = parsed;
    } catch {
      // not JSON string
    }
  }
  if (Array.isArray(rawList) && rawList.length > 0) {
    const list = rawList.map(s => String(s || '').trim()).filter(Boolean);
    if (list.length > 0) return list;
  }
  const raw = String(data.replacementName || data.remplacantName || data.replacement_name || data.remplacant_name || '').trim();
  if (raw) {
    if (raw.startsWith('[') && raw.endsWith(']')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(s => String(s || '').trim()).filter(Boolean);
      } catch {}
    }
    if (raw.includes('\n')) {
      return raw.split('\n').map(s => s.trim()).filter(Boolean);
    }
    if (raw.includes(',')) {
      return raw.split(',').map(s => s.trim()).filter(Boolean);
    }
    return [raw];
  }
  return [];
};

export interface CurrentAgentInfo {
  name: string | null;
  id: string | null;              // null si c'est un remplaçant (pas d'ID stocké dans projects)
  isReplacement: boolean;         // true si c'est le dernier remplaçant, false si c'est l'agent initial
  replacementIndex: number | null; // index dans replacement_names (0-based), null si agent initial
}

/**
 * Retourne l'agent ACTUEL d'un projet :
 * - Si replacement_names a des entrées → dernier remplaçant
 * - Sinon → agent_name / agent_id (agent initial)
 */
export function getCurrentActiveAgent(project: any): CurrentAgentInfo {
  if (!project) {
    return { name: null, id: null, isReplacement: false, replacementIndex: null };
  }

  // 1. Extraire la liste des remplaçants
  const replacementList: string[] = extractReplacementList(project)
    .map((s: string) => String(s || '').trim())
    .filter((s: string) => s && s !== 'N/A');

  // 2. Si des remplaçants existent → le dernier est l'actuel
  if (replacementList.length > 0) {
    const lastIndex = replacementList.length - 1;
    return {
      name: replacementList[lastIndex],
      id: null,
      isReplacement: true,
      replacementIndex: lastIndex,
    };
  }

  // 3. Sinon → agent initial
  const agentName = String(project.agent_name || project.agentName || '').trim();
  const agentId = project.agent_id || project.agentId || null;

  const isValidName = Boolean(agentName && agentName !== 'N/A' && agentName !== '');

  return {
    name: isValidName ? agentName : null,
    id: agentId || null,
    isReplacement: false,
    replacementIndex: null,
  };
}

/**
 * Wrapper : est-ce que le projet a déjà un agent actif (peu importe qui) ?
 */
export function hasActiveAgent(project: any): boolean {
  const current = getCurrentActiveAgent(project);
  return Boolean(current.name || current.id);
}

/**
 * Wrapper : le nouvel employé lié deviendra-t-il agent ou remplaçant ?
 */
export function getRoleForNewLink(project: any): 'agent' | 'replacement' {
  return hasActiveAgent(project) ? 'replacement' : 'agent';
}

/**
 * Returns the current active agent. If there has been a replacement, 
 * returns the latest replacement agent name. Otherwise returns the initial agentName.
 */
export function getCurrentAgent(project?: any): string {
  if (!project) return '';
  return getCurrentActiveAgent(project).name || '';
}

export type ScheduleType = 'Production' | 'Training';

/**
 * Determines whether project is currently in Production Schedule or Training Schedule.
 */
export function getScheduleType(project?: {
  scheduleType?: string;
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule?: string;
} | null): ScheduleType {
  if (!project) return 'Production';
  const rawType = (project.scheduleType || '').trim().toLowerCase();
  if (rawType === 'training' || rawType === 'formation') {
    return 'Training';
  }
  if (rawType === 'production') {
    return 'Production';
  }
  if (project.trainingSchedule && !project.productionSchedule && !project.workSchedule) {
    return 'Training';
  }
  return 'Production';
}

/**
 * Returns the active schedule string for the project.
 */
export function getActiveSchedule(project?: {
  scheduleType?: string;
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule?: string;
} | null): string {
  if (!project) return '';
  const type = getScheduleType(project);
  if (type === 'Training') {
    return project.trainingSchedule || project.workSchedule || '';
  }
  return project.productionSchedule || project.workSchedule || '';
}

/**
 * Returns formatted schedule label with type prefix.
 */
export function getFormattedSchedule(project?: {
  scheduleType?: string;
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule?: string;
} | null, isFr: boolean = true): string {
  if (!project) return 'N/A';
  const type = getScheduleType(project);
  const sched = getActiveSchedule(project);
  if (!sched) return 'N/A';
  const label = type === 'Training' 
    ? (isFr ? 'Formation' : 'Training') 
    : (isFr ? 'Production' : 'Production');
  return `[${label}] ${sched}`;
}


