// src/services/agentService.ts
import { supabase } from '../lib/supabase';
import { extractTime } from './pointageService';
import { MESSAGES } from '../utils/messages';
import { createSafeError, logError } from '../utils/errorHandler';

export interface Agent {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  actif: boolean;
  heure_debut: string | null;
  heure_fin: string | null;
  jours_travailles: string[] | null;
  password?: string | null;
}

export const agentService = {
  async getAllAgents(): Promise<Agent[]> {
    try {
      const { data, error } = await supabase
        .from('agents')
        .select('id, nom, prenom, email, role, actif, heure_debut, heure_fin, jours_travailles, password')
        .eq('actif', true)
        .order('nom', { ascending: true })
        .order('prenom', { ascending: true });

      if (error) {
        logError('Error fetching agents', error);
        throw createSafeError(error, MESSAGES.ERROR.LOAD_AGENTS);
      }

      return (data || []).map((row: any) => ({
        ...row,
        role: row.role?.toLowerCase() === 'manager' ? 'staff' : (row.role || 'agent'),
        heure_debut: row.heure_debut ? extractTime(row.heure_debut) : null,
        heure_fin: row.heure_fin ? extractTime(row.heure_fin) : null,
      }));
    } catch (err) {
      logError('getAllAgents', err);
      throw createSafeError(err, MESSAGES.ERROR.LOAD_AGENTS);
    }
  },

  async getAgentById(id: string): Promise<Agent | null> {
    try {
      const { data, error } = await supabase
        .from('agents')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        logError('Error fetching agent by id', error);
        throw createSafeError(error, MESSAGES.ERROR.FETCH);
      }

      if (!data) return null;

      return {
        ...data,
        role: data.role?.toLowerCase() === 'manager' ? 'staff' : (data.role || 'agent'),
        heure_debut: data.heure_debut ? extractTime(data.heure_debut) : null,
        heure_fin: data.heure_fin ? extractTime(data.heure_fin) : null,
      };
    } catch (err) {
      logError('getAgentById', err);
      throw createSafeError(err, MESSAGES.ERROR.FETCH);
    }
  }
};
