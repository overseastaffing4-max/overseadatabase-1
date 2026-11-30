// src/services/projectService.ts
import { supabase } from './supabase';
import { UserProject } from '../types/userInformation';

export interface Project {
  id: string;
  companyName: string;
  clientAccount: string;
  agentName: string;
  scheduleType?: 'Production' | 'Training' | string;
  productionSchedule?: string;
  trainingSchedule?: string;
  workSchedule?: string;
  dayOff: string | string[];
  weeklyHours: string;
  employmentType: string;
  employmentStatus: string;
  startDate: string;
  endDate: string;
  idCreatedBy?: string;
  trainingDuration: string;
  isReplacement: string;
  replacementName?: string;
  remplacantName?: string;
  replacementNames?: string[];
  languages: string[];
  shiftType: string;
  comments: string;
  equipmentProvided: string;
  agentId?: string;
  equipmentStatus: string;
  equipmentCondition: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;

  // Snake_case aliases for direct DB access compatibility
  company_name?: string;
  client_account?: string;
  agent_name?: string;
  agent_id?: string;
  schedule_type?: string;
  production_schedule?: string;
  training_schedule?: string;
  work_schedule?: string;
  day_off?: string[] | string;
  weekly_hours?: string;
  employment_type?: string;
  employment_status?: string;
  start_date?: string;
  end_date?: string;
  training_duration?: string;
  is_replacement?: string;
  replacement_name?: string;
  remplacant_name?: string;
  replacement_names?: string[];
  shift_type?: string;
  equipment_provided?: string;
  equipment_status?: string;
  equipment_condition?: string;
  is_active?: boolean;
  id_created_by?: string;
  created_at?: string;
  updated_at?: string;
  clientRole?: string;
}

export interface AddProjectData {
  project_name: string;
  company_name: string;
  company_contact?: string | null;
  user_name_on_project?: string | null;
  user_name?: string | null;
  user_id_on_project?: string | null;
  role_on_project?: string | null;
  supervisor?: string | null;
  schedule?: string | null;
  contract_type?: string | null;
  payment_frequency?: string | null;
  performance_rating?: number | null;
  client_feedback?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  status_reason?: string | null;
  hourly_rate?: number | null;
  weekly_hours?: number | null;
  notes?: string | null;
  created_by?: string | null;
}

/**
 * Normalise un enregistrement de la table Supabase `projects` vers le modèle `Project`
 * en exposant à la fois les propriétés camelCase (attendues par le composant React)
 * et snake_case (pour compatibilité SQL).
 */
export function mapRowToProject(row: any): Project {
  if (!row) return {} as Project;

  const dayOffList = Array.isArray(row.day_off)
    ? row.day_off
    : typeof row.day_off === 'string'
      ? row.day_off.split(',').map((s: string) => s.trim()).filter(Boolean)
      : [];

  const langList = Array.isArray(row.languages)
    ? row.languages
    : typeof row.languages === 'string'
      ? row.languages.split(',').map((s: string) => s.trim()).filter(Boolean)
      : [];

  const repNamesList: string[] = (() => {
    const raw = row.replacement_names;
    if (Array.isArray(raw)) {
      return raw.map((s: any) => String(s || '').trim()).filter(Boolean);
    }
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed.map((s: any) => String(s || '').trim()).filter(Boolean);
          }
        } catch {
          // fallback to comma split
        }
      }
      return trimmed.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return [];
  })();

  const repName = row.replacement_name || row.remplacant_name || (repNamesList.length > 0 ? repNamesList.join(', ') : '');

  const project: Project = {
    id: String(row.id || ''),
    companyName: row.company_name || row.companyName || '',
    clientAccount: row.client_account || row.clientAccount || '',
    agentName: row.agent_name || row.agentName || '',
    agentId: row.agent_id || row.agentId || '',
    scheduleType: row.schedule_type || row.scheduleType || 'Production',
    productionSchedule: row.production_schedule || row.productionSchedule || '',
    trainingSchedule: row.training_schedule || row.trainingSchedule || '',
    workSchedule: row.work_schedule || row.workSchedule || row.production_schedule || '',
    dayOff: dayOffList,
    weeklyHours: row.weekly_hours || row.weeklyHours || '40 Hours',
    employmentType: row.employment_type || row.employmentType || 'Full-time',
    employmentStatus: row.employment_status || row.employmentStatus || 'Active',
    startDate: row.start_date || row.startDate || '',
    endDate: row.end_date || row.endDate || '',
    idCreatedBy: row.id_created_by || row.idCreatedBy || '',
    trainingDuration: row.training_duration || row.trainingDuration || '1 Week',
    isReplacement: row.is_replacement || row.isReplacement || 'No',
    replacementName: repName,
    remplacantName: repName,
    replacementNames: repNamesList,
    languages: langList,
    shiftType: row.shift_type || row.shiftType || 'Day Shift',
    comments: row.comments || '',
    equipmentProvided: row.equipment_provided || row.equipmentProvided || 'No',
    equipmentStatus: row.equipment_status || row.equipmentStatus || 'N/A',
    equipmentCondition: row.equipment_condition || row.equipmentCondition || 'N/A',
    isActive: row.is_active !== undefined ? Boolean(row.is_active) : (row.isActive !== undefined ? Boolean(row.isActive) : true),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),

    // Snake_case aliases
    company_name: row.company_name || row.companyName || '',
    client_account: row.client_account || row.clientAccount || '',
    agent_name: row.agent_name || row.agentName || '',
    agent_id: row.agent_id || row.agentId || '',
    schedule_type: row.schedule_type || row.scheduleType || 'Production',
    production_schedule: row.production_schedule || row.productionSchedule || '',
    training_schedule: row.training_schedule || row.trainingSchedule || '',
    work_schedule: row.work_schedule || row.workSchedule || '',
    day_off: dayOffList,
    weekly_hours: row.weekly_hours || row.weeklyHours || '40 Hours',
    employment_type: row.employment_type || row.employmentType || 'Full-time',
    employment_status: row.employment_status || row.employmentStatus || 'Active',
    start_date: row.start_date || row.startDate || '',
    end_date: row.end_date || row.endDate || '',
    training_duration: row.training_duration || row.trainingDuration || '1 Week',
    is_replacement: row.is_replacement || row.isReplacement || 'No',
    replacement_name: repName,
    remplacant_name: repName,
    replacement_names: repNamesList,
    shift_type: row.shift_type || row.shiftType || 'Day Shift',
    equipment_provided: row.equipment_provided || row.equipmentProvided || 'No',
    equipment_status: row.equipment_status || row.equipmentStatus || 'N/A',
    equipment_condition: row.equipment_condition || row.equipmentCondition || 'N/A',
    is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
    id_created_by: row.id_created_by || row.idCreatedBy || '',
    created_at: row.created_at || row.createdAt || '',
    updated_at: row.updated_at || row.updatedAt || '',
  };

  return project;
}

/**
 * Convertit un objet partiel de projet vers les colonnes snake_case de la table Supabase `projects`.
 */
export function mapProjectToRow(data: Partial<Project>): Record<string, any> {
  const row: Record<string, any> = {};

  if (data.id !== undefined) row.id = data.id;

  if (data.companyName !== undefined || data.company_name !== undefined) {
    row.company_name = (data.companyName ?? data.company_name)?.trim();
  }
  if (data.clientAccount !== undefined || data.client_account !== undefined) {
    row.client_account = (data.clientAccount ?? data.client_account)?.trim();
  }
  if (data.agentName !== undefined || data.agent_name !== undefined) {
    row.agent_name = (data.agentName ?? data.agent_name)?.trim();
  }
  if (data.agentId !== undefined || data.agent_id !== undefined) {
    row.agent_id = (data.agentId ?? data.agent_id) || null;
  }
  if (data.scheduleType !== undefined || data.schedule_type !== undefined) {
    row.schedule_type = data.scheduleType ?? data.schedule_type;
  }
  if (data.productionSchedule !== undefined || data.production_schedule !== undefined) {
    row.production_schedule = data.productionSchedule ?? data.production_schedule;
  }
  if (data.trainingSchedule !== undefined || data.training_schedule !== undefined) {
    row.training_schedule = data.trainingSchedule ?? data.training_schedule;
  }
  if (data.workSchedule !== undefined || data.work_schedule !== undefined) {
    row.work_schedule = data.workSchedule ?? data.work_schedule;
  }
  if (data.dayOff !== undefined || data.day_off !== undefined) {
    const dOff = data.dayOff ?? data.day_off;
    row.day_off = Array.isArray(dOff) ? dOff : typeof dOff === 'string' ? [dOff] : [];
  }
  if (data.weeklyHours !== undefined || data.weekly_hours !== undefined) {
    row.weekly_hours = data.weeklyHours ?? data.weekly_hours;
  }
  if (data.employmentType !== undefined || data.employment_type !== undefined) {
    row.employment_type = data.employmentType ?? data.employment_type;
  }
  if (data.employmentStatus !== undefined || data.employment_status !== undefined) {
    row.employment_status = data.employmentStatus ?? data.employment_status;
  }
  if (data.startDate !== undefined || data.start_date !== undefined) {
    row.start_date = data.startDate ?? data.start_date ?? null;
  }
  if (data.endDate !== undefined || data.end_date !== undefined) {
    row.end_date = data.endDate ?? data.end_date ?? null;
  }
  if (data.trainingDuration !== undefined || data.training_duration !== undefined) {
    row.training_duration = data.trainingDuration ?? data.training_duration;
  }
  if (data.isReplacement !== undefined || data.is_replacement !== undefined) {
    row.is_replacement = data.isReplacement ?? data.is_replacement;
  }
  if (data.replacementName !== undefined || data.replacement_name !== undefined) {
    row.replacement_name = data.replacementName ?? data.replacement_name ?? null;
  }
  if (data.remplacantName !== undefined || data.remplacant_name !== undefined) {
    row.remplacant_name = data.remplacantName ?? data.remplacant_name ?? null;
  }
  if (data.replacementNames !== undefined || data.replacement_names !== undefined) {
    const reps = data.replacementNames ?? data.replacement_names;
    row.replacement_names = Array.isArray(reps) ? reps : [];
  }
  if (data.languages !== undefined) {
    row.languages = Array.isArray(data.languages) ? data.languages : [];
  }
  if (data.shiftType !== undefined || data.shift_type !== undefined) {
    row.shift_type = data.shiftType ?? data.shift_type;
  }
  if (data.equipmentProvided !== undefined || data.equipment_provided !== undefined) {
    row.equipment_provided = data.equipmentProvided ?? data.equipment_provided;
  }
  if (data.equipmentStatus !== undefined || data.equipment_status !== undefined) {
    row.equipment_status = data.equipmentStatus ?? data.equipment_status;
  }
  if (data.equipmentCondition !== undefined || data.equipment_condition !== undefined) {
    row.equipment_condition = data.equipmentCondition ?? data.equipment_condition;
  }
  if (data.comments !== undefined) {
    row.comments = data.comments;
  }
  if (data.isActive !== undefined || data.is_active !== undefined) {
    row.is_active = Boolean(data.isActive ?? data.is_active);
  }
  if (data.idCreatedBy !== undefined || data.id_created_by !== undefined) {
    row.id_created_by = data.idCreatedBy ?? data.id_created_by ?? null;
  }

  return row;
}

export const projectService = {
  /**
   * Récupérer tous les projets depuis la table Supabase `projects`
   */
  async getAllProjects(): Promise<Project[]> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Erreur getAllProjects:', error);
      throw error;
    }
    return (data || []).map(mapRowToProject);
  },

  /**
   * Récupérer un projet par son ID
   */
  async getProjectById(id: string): Promise<Project | null> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Erreur getProjectById:', error);
      throw error;
    }
    return data ? mapRowToProject(data) : null;
  },

  /**
   * Créer un nouveau projet dans la table `projects`
   */
  async createProject(projectData: Partial<Project>): Promise<Project> {
    const rowPayload = mapProjectToRow(projectData);
    
    // Assurer un identifiant si non fourni
    if (!rowPayload.id) {
      rowPayload.id = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    }
    rowPayload.created_at = new Date().toISOString();
    rowPayload.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('projects')
      .insert([rowPayload])
      .select()
      .single();

    if (error) {
      console.error('Erreur createProject:', error);
      throw error;
    }
    return mapRowToProject(data);
  },

  /**
   * Mettre à jour un projet existant
   */
  async updateProject(id: string, projectData: Partial<Project>): Promise<Project> {
    const rowPayload = mapProjectToRow(projectData);
    delete rowPayload.id; // Ne pas modifier la clé primaire
    rowPayload.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('projects')
      .update(rowPayload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Erreur updateProject:', error);
      throw error;
    }
    return mapRowToProject(data);
  },

  /**
   * Supprimer un projet
   */
  async deleteProject(id: string): Promise<void> {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Erreur deleteProject:', error);
      throw error;
    }
  },

  /**
   * Filtrer les projets actifs
   */
  async getActiveProjects(): Promise<Project[]> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Erreur getActiveProjects:', error);
      throw error;
    }
    return (data || []).map(mapRowToProject);
  },

  /**
   * Rechercher des projets par entreprise
   */
  async searchByCompany(companyName: string): Promise<Project[]> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .ilike('company_name', `%${companyName}%`)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapRowToProject);
  },

  /**
   * Rechercher des projets par agent
   */
  async searchByAgent(agentName: string): Promise<Project[]> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .ilike('agent_name', `%${agentName}%`)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapRowToProject);
  },

  /**
   * Méthodes de compatibilité avec les affectations d'employés RH (`user_projects`)
   */
  async getProjectsByUserId(userId: string): Promise<UserProject[]> {
    const { data, error } = await supabase
      .from('user_projects')
      .select('*')
      .eq('user_information_id', userId)
      .order('start_date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async addProject(employeeId: string, projectData: AddProjectData): Promise<UserProject> {
    if (!employeeId) throw new Error('Identifiant employé requis.');
    if (!projectData.project_name || !projectData.company_name) {
      throw new Error('Le nom du projet et la compagnie sont obligatoires.');
    }

    const payload = {
      user_information_id: employeeId,
      project_name: projectData.project_name.trim(),
      company_name: projectData.company_name.trim(),
      start_date: projectData.start_date || new Date().toISOString().split('T')[0],
      company_contact: projectData.company_contact?.trim() || null,
      user_name_on_project: (projectData.user_name_on_project || projectData.user_name)?.trim() || null,
      user_id_on_project: projectData.user_id_on_project?.trim() || null,
      role_on_project: projectData.role_on_project?.trim() || null,
      supervisor: projectData.supervisor?.trim() || null,
      end_date: projectData.end_date || null,
      status: projectData.status || 'active',
      status_reason: projectData.status_reason?.trim() || null,
      hourly_rate: projectData.hourly_rate !== undefined && projectData.hourly_rate !== null ? Number(projectData.hourly_rate) : null,
      weekly_hours: projectData.weekly_hours !== undefined && projectData.weekly_hours !== null ? Number(projectData.weekly_hours) : null,
      schedule: projectData.schedule?.trim() || null,
      contract_type: projectData.contract_type || null,
      payment_frequency: projectData.payment_frequency || null,
      performance_rating: projectData.performance_rating !== undefined && projectData.performance_rating !== null ? Number(projectData.performance_rating) : null,
      client_feedback: projectData.client_feedback?.trim() || null,
      notes: projectData.notes?.trim() || null,
      created_by: projectData.created_by || null,
    };

    const { data, error } = await supabase
      .from('user_projects')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};

export default projectService;
