import { supabase } from '../lib/supabase';

export interface ProjectFromTable {
  id: string;
  company_name: string;
  client_account: string | null;
  agent_name: string | null;
  agent_id: string | null;
  schedule_type: 'Production' | 'Training' | null;
  production_schedule: string | null;
  training_schedule: string | null;
  work_schedule: string | null;
  day_off: string[] | null;
  weekly_hours: string | null;
  employment_type: string | null;
  employment_status: 'Active' | 'Upcoming' | 'Terminated' | string | null;
  start_date: string | null;
  end_date: string | null;
  training_duration: string | null;
  is_replacement: 'Yes' | 'No' | string | null;
  replacement_name: string | null;
  replacement_names: string[] | null;
  languages: string[] | null;
  shift_type: string | null;
  equipment_provided: 'Yes' | 'No' | string | null;
  equipment_status: string | null;
  equipment_condition: string | null;
  comments: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  user_role_in_project: 'agent' | 'replacement'; // déterminé par la requête
}

function safeParseJsonArray(val: any): string[] | null {
  if (!val) return null;
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const projectsService = {
  /**
   * Récupère tous les projets où l'utilisateur est agent principal OU remplaçant
   * Utilise project_agents pour la jointure fiable
   */
  async getProjectsByUserId(userId: string): Promise<ProjectFromTable[]> {
    try {
      // 1. Récupérer les project_id depuis project_agents avec le rôle
      const { data: links, error: linksError } = await supabase
        .from('project_agents')
        .select('project_id, role')
        .eq('user_information_id', userId);

      if (linksError) throw linksError;
      if (!links || links.length === 0) return [];

      const projectIds = links.map(l => l.project_id);
      const roleMap = new Map<string, 'agent' | 'replacement'>();
      links.forEach(l => roleMap.set(l.project_id, l.role as 'agent' | 'replacement'));

      // 2. Charger les projets correspondants
      const { data: projects, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .in('id', projectIds)
        .order('start_date', { ascending: false, nullsFirst: false });

      if (projectsError) throw projectsError;

      return (projects || []).map((p: any) => ({
        ...p,
        day_off: safeParseJsonArray(p.day_off),
        replacement_names: safeParseJsonArray(p.replacement_names),
        languages: safeParseJsonArray(p.languages),
        user_role_in_project: roleMap.get(p.id) || 'agent',
      })) as ProjectFromTable[];
    } catch (err) {
      console.warn('projectsService.getProjectsByUserId error:', err);
      return [];
    }
  },

  /**
   * Récupère un projet par son id (avec toutes ses infos)
   */
  async getProjectById(projectId: string): Promise<ProjectFromTable | null> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    if (!data) return null;

    return {
      ...data,
      day_off: safeParseJsonArray(data.day_off),
      replacement_names: safeParseJsonArray(data.replacement_names),
      languages: safeParseJsonArray(data.languages),
      user_role_in_project: 'agent',
    } as ProjectFromTable;
  },
};
