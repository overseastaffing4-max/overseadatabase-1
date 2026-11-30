// src/services/projectHistoryService.ts
import { supabase } from './supabase';

export interface HistoryLog {
  id?: string;
  project_id?: string | null;
  projectId?: string | null;
  action_type: 'create' | 'update' | 'delete' | 'export_pdf' | 'login' | 'pin_change' | string;
  action?: string;
  action_description?: string | null;
  details?: string | null;
  before_data?: any;
  previousState?: any;
  after_data?: any;
  newState?: any;
  performed_by?: string | null;
  nom?: string | null;
  nameUser?: string | null;
  user?: string | null;
  role?: string | null;
  performed_at?: string;
  date?: string;
  ip_address?: string | null;
  user_agent?: string | null;
  is_reverted?: boolean;
  isReverted?: boolean;
  reverted_at?: string;
  revertedAt?: string;
  reverted_by?: string;
  revertedBy?: string;
}

export const projectHistoryService = {
  /**
   * Récupérer tout l'historique de projet
   */
  async getAllHistory(limitCount = 500): Promise<HistoryLog[]> {
    const { data, error } = await supabase
      .from('project_history')
      .select('*')
      .order('performed_at', { ascending: false })
      .limit(limitCount);

    if (error) {
      console.error('Erreur getAllHistory:', error);
      throw error;
    }
    return (data || []).map(row => {
      const isReverted = Boolean(
        row.is_reverted ||
        (row.action_description && row.action_description.includes('[ANNULÉ'))
      );

      return {
        ...row,
        id: row.id,
        projectId: row.project_id,
        details: row.action_description,
        action: row.action_type === 'create' 
          ? 'AJOUTER NOUVEL LIGNE'
          : row.action_type === 'delete'
            ? 'EFFACER NOUVEL LIGNE'
            : row.action_type === 'export_pdf'
              ? 'Téléchargement PDF'
              : row.action_type === 'login'
                ? 'Connexion aux Paramètres'
                : row.action_type === 'pin_change'
                  ? 'Modification Code PIN'
                  : (row.action_type?.toUpperCase() || 'MODIFIER'),
        previousState: row.before_data,
        newState: row.after_data,
        nom: row.performed_by,
        nameUser: row.performed_by,
        user: row.performed_by,
        date: row.performed_at,
        isReverted: isReverted,
        is_reverted: isReverted,
        revertedAt: row.reverted_at,
        revertedBy: row.reverted_by,
      };
    });
  },

  /**
   * Récupérer l'historique spécifique à un projet
   */
  async getProjectHistory(projectId: string): Promise<HistoryLog[]> {
    const { data, error } = await supabase
      .from('project_history')
      .select('*')
      .eq('project_id', projectId)
      .order('performed_at', { ascending: false });

    if (error) {
      console.error('Erreur getProjectHistory:', error);
      throw error;
    }
    return (data || []).map(row => ({
      ...row,
      id: row.id,
      projectId: row.project_id,
      details: row.action_description,
      previousState: row.before_data,
      newState: row.after_data,
      nom: row.performed_by,
      nameUser: row.performed_by,
      user: row.performed_by,
      date: row.performed_at,
    }));
  },

  /**
   * Récupérer la dernière connexion enregistrée
   */
  async getLastLogin(nameUser?: string): Promise<HistoryLog | null> {
    try {
      let query = supabase
        .from('project_history')
        .select('*')
        .eq('action_type', 'login')
        .order('performed_at', { ascending: false })
        .limit(1);

      if (nameUser) {
        query = query.ilike('performed_by', nameUser.trim());
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) return null;

      const row = data[0];
      return {
        ...row,
        id: row.id,
        nom: row.performed_by,
        nameUser: row.performed_by,
        user: row.performed_by,
        date: row.performed_at,
        details: row.action_description,
      };
    } catch {
      return null;
    }
  },

  /**
   * Supprimer tout l'historique (action Super Admin)
   */
  async clearAllHistory(): Promise<void> {
    const { error } = await supabase
      .from('project_history')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      console.error('Erreur clearAllHistory:', error);
      throw error;
    }
  },

  /**
   * Enregistrer une connexion utilisateur
   */
  async logLogin(nameUser: string, role?: string): Promise<void> {
    const userRole = role || 'Admin';
    await this.log({
      action_type: 'login',
      action_description: `Connexion au panneau de configuration des paramètres par ${nameUser} (${userRole})`,
      performed_by: nameUser,
    });
  },

  /**
   * Enregistrer un log d'action dans project_history
   */
  async log(action: Partial<HistoryLog>): Promise<void> {
    try {
      let ua: string | null = null;
      if (typeof navigator !== 'undefined') {
        ua = navigator.userAgent || null;
      }

      const payload = {
        project_id: action.project_id || action.projectId || null,
        action_type: action.action_type || action.action || 'update',
        action_description: action.action_description || action.details || null,
        before_data: action.before_data || action.previousState || null,
        after_data: action.after_data || action.newState || null,
        performed_by: action.performed_by || action.nom || action.nameUser || 'Admin',
        performed_at: action.performed_at || action.date || new Date().toISOString(),
        user_agent: action.user_agent || ua,
        ip_address: action.ip_address || null,
      };

      const { error } = await supabase
        .from('project_history')
        .insert([payload]);

      if (error) {
        console.warn('Erreur non bloquante log project_history:', error.message);
      }
    } catch (err) {
      console.warn('Erreur lors de l\'enregistrement de l\'historique projet:', err);
    }
  },
};

export default projectHistoryService;
