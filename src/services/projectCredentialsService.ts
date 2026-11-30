// src/services/projectCredentialsService.ts
import { supabase } from './supabase';

export interface Credential {
  id: string;
  name_user: string;
  nameUser?: string;
  name?: string;
  pin: string;
  pinCode?: string;
  role: 'Super Admin' | 'Admin' | 'Member' | string;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
}

export const projectCredentialsService = {
  /**
   * Récupérer tous les credentials
   */
  async getAllCredentials(): Promise<Credential[]> {
    const { data, error } = await supabase
      .from('project_credentials')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Erreur getAllCredentials:', error);
      throw error;
    }
    return (data || []).map(item => ({
      ...item,
      nameUser: item.name_user,
      name: item.name_user,
      pinCode: item.pin,
      createdAt: item.created_at,
    }));
  },

  /**
   * Récupérer un utilisateur par son nom
   */
  async getUserByName(nameUser: string): Promise<Credential | null> {
    const { data, error } = await supabase
      .from('project_credentials')
      .select('*')
      .ilike('name_user', nameUser.trim())
      .maybeSingle();

    if (error) {
      console.error('Erreur getUserByName:', error);
      return null;
    }
    if (!data) return null;

    return {
      ...data,
      nameUser: data.name_user,
      name: data.name_user,
      pinCode: data.pin,
      createdAt: data.created_at,
    };
  },

  /**
   * Vérifier un PIN avec support de fallback de sécurité
   */
  async verifyPin(pin: string): Promise<Credential | null> {
    const cleanPin = (pin || '').trim();
    if (!cleanPin) return null;

    try {
      const { data, error } = await supabase
        .from('project_credentials')
        .select('*')
        .eq('pin', cleanPin)
        .limit(1);

      if (!error && data && data.length > 0) {
        const row = data[0];
        return {
          id: row.id,
          name_user: row.name_user,
          nameUser: row.name_user,
          name: row.name_user,
          pin: row.pin,
          pinCode: row.pin,
          role: row.role || 'Admin',
          created_at: row.created_at,
          createdAt: row.created_at,
        };
      }
    } catch (err) {
      console.warn('Erreur vérification PIN dans Supabase:', err);
    }

    // Code PIN de secours master
    if (cleanPin === '202608') {
      return {
        id: 'master-mike',
        name_user: 'MIKE THOMPSON',
        nameUser: 'MIKE THOMPSON',
        name: 'MIKE THOMPSON',
        pin: '202608',
        pinCode: '202608',
        role: 'Super Admin',
        created_at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
    }

    return null;
  },

  /**
   * Vérifier si un code PIN est déjà attribué
   */
  async isPinTaken(pin: string, excludeId?: string): Promise<boolean> {
    const cleanPin = (pin || '').trim();
    if (!cleanPin) return false;

    let query = supabase
      .from('project_credentials')
      .select('id')
      .eq('pin', cleanPin);

    if (excludeId) {
      query = query.neq('id', excludeId);
    }

    const { data, error } = await query;
    if (error) {
      console.warn('Erreur isPinTaken:', error);
      return false;
    }
    return Boolean(data && data.length > 0);
  },

  /**
   * Créer un credential
   */
  async createCredential(credential: Partial<Credential>): Promise<Credential> {
    const payload = {
      name_user: (credential.name_user || credential.nameUser || credential.name || 'Utilisateur').trim(),
      pin: (credential.pin || credential.pinCode || '000000').trim(),
      role: credential.role || 'Member',
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('project_credentials')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error('Erreur createCredential:', error);
      throw error;
    }
    return {
      ...data,
      nameUser: data.name_user,
      name: data.name_user,
      pinCode: data.pin,
      createdAt: data.created_at,
    };
  },

  /**
   * Mettre à jour un credential
   */
  async updateCredential(id: string, credential: Partial<Credential>): Promise<Credential> {
    const payload: Record<string, any> = {};
    if (credential.name_user !== undefined || credential.nameUser !== undefined || credential.name !== undefined) {
      payload.name_user = (credential.name_user || credential.nameUser || credential.name)?.trim();
    }
    if (credential.pin !== undefined || credential.pinCode !== undefined) {
      payload.pin = (credential.pin || credential.pinCode)?.trim();
    }
    if (credential.role !== undefined) {
      payload.role = credential.role;
    }

    const { data, error } = await supabase
      .from('project_credentials')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Erreur updateCredential:', error);
      throw error;
    }
    return {
      ...data,
      nameUser: data.name_user,
      name: data.name_user,
      pinCode: data.pin,
      createdAt: data.created_at,
    };
  },

  /**
   * Mettre à jour le rôle d'un administrateur
   */
  async updateRole(id: string, role: string): Promise<void> {
    const { error } = await supabase
      .from('project_credentials')
      .update({ role })
      .eq('id', id);

    if (error) {
      console.error('Erreur updateRole:', error);
      throw error;
    }
  },

  /**
   * Mettre à jour le code PIN d'un utilisateur par son nom
   */
  async updatePin(nameUser: string, newPin: string): Promise<void> {
    const cleanPin = newPin.trim();
    const cleanName = nameUser.trim();

    const { error } = await supabase
      .from('project_credentials')
      .update({ pin: cleanPin })
      .ilike('name_user', cleanName);

    if (error) {
      console.error('Erreur updatePin:', error);
      throw error;
    }
  },

  /**
   * Renommer un utilisateur
   */
  async renameUser(id: string, newName: string): Promise<void> {
    const { error } = await supabase
      .from('project_credentials')
      .update({ name_user: newName.trim() })
      .eq('id', id);

    if (error) {
      console.error('Erreur renameUser:', error);
      throw error;
    }
  },

  /**
   * Supprimer un credential
   */
  async deleteCredential(id: string): Promise<void> {
    const { error } = await supabase
      .from('project_credentials')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Erreur deleteCredential:', error);
      throw error;
    }
  },
};

export default projectCredentialsService;
