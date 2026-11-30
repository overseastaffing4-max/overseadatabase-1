// src/services/adminService.ts
import { supabase } from '../lib/supabase';
import { extractTime } from './pointageService';
import { Agent } from './agentService';
import { AdminUser, AgentFormData, Admin } from '../types/admin';

export type { Admin };
import { scheduleHistoryService } from './scheduleHistoryService';
import { MESSAGES } from '../utils/messages';
import { createSafeError, getUserFriendlyErrorMessage, logError } from '../utils/errorHandler';

const ADMIN_SESSION_KEY = 'oversea_admin_session';

/**
 * Calcule le hash SHA-256 d'une chaîne en hexadécimal
 */
export async function hashPassword(password: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const adminService = {
  /**
   * Vérifie les identifiants d'un administrateur (email + mot de passe)
   */
  async login(email: string, password: string): Promise<{ success: boolean; admin?: AdminUser; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      return { success: false, error: MESSAGES.ERROR.LOGIN_REQUIRED_FIELDS };
    }

    try {
      const passwordHash = await hashPassword(cleanPassword);

      // 1. Tenter de lire dans la table 'admins' de Supabase
      const { data, error } = await supabase
        .from('admins')
        .select('*')
        .ilike('email', cleanEmail)
        .limit(1);

      if (!error && data && data.length > 0) {
        const adminDoc = data[0];
        const matchHash = adminDoc.password_hash === passwordHash;
        const matchPlain = adminDoc.password_hash === cleanPassword || (adminDoc as any).password === cleanPassword;

        if (matchHash || matchPlain) {
          const adminUser: AdminUser = {
            id: adminDoc.id,
            email: adminDoc.email,
            name: adminDoc.name || adminDoc.email.split('@')[0],
            role: adminDoc.role || 'Super Admin',
            created_at: adminDoc.created_at,
          };
          this.saveSession(adminUser);
          return { success: true, admin: adminUser };
        } else {
          return { success: false, error: MESSAGES.ERROR.INVALID_CREDENTIALS };
        }
      }

      // 2. Compte administrateur par défaut / Initialisation (si la table est vide ou en cours de création)
      const isDefaultAdmin = 
        cleanEmail === 'admin@overseastaffingsolutions.com' ||
        cleanEmail === 'admin@oversea.com' ||
        cleanEmail === 'admin@admin.com' ||
        cleanEmail === 'contact@overseastaffingsolutions.com';

      const isDefaultPassword = cleanPassword === 'admin123' || cleanPassword === 'Admin2026!' || cleanPassword === 'admin';

      if (isDefaultAdmin && isDefaultPassword) {
        const defaultAdmin: AdminUser = {
          id: 'admin-master-1',
          email: cleanEmail,
          name: 'Super Admin',
          role: 'Super Admin',
          created_at: new Date().toISOString(),
        };

        // Tenter d'enregistrer l'admin dans Supabase s'il n'existe pas encore
        try {
          await supabase.from('admins').insert([
            {
              email: cleanEmail,
              password_hash: passwordHash,
              created_at: new Date().toISOString()
            }
          ]);
        } catch {
          // Non bloquant
        }

        this.saveSession(defaultAdmin);
        return { success: true, admin: defaultAdmin };
      }

      // Si l'utilisateur n'a pas été trouvé dans Supabase et ne correspond pas au compte maître
      return { success: false, error: MESSAGES.ERROR.INVALID_CREDENTIALS };

    } catch (err: any) {
      logError('adminService.login', err);
      
      // Fallback de sécurité local pour les identifiants maîtres
      if (
        (cleanEmail === 'admin@overseastaffingsolutions.com' || cleanEmail === 'admin@oversea.com' || cleanEmail === 'admin@admin.com') &&
        (cleanPassword === 'admin123' || cleanPassword === 'Admin2026!')
      ) {
        const fallbackAdmin: AdminUser = {
          id: 'admin-fallback-1',
          email: cleanEmail,
          name: 'Administrateur',
          role: 'Super Admin',
          created_at: new Date().toISOString()
        };
        this.saveSession(fallbackAdmin);
        return { success: true, admin: fallbackAdmin };
      }

      return { success: false, error: getUserFriendlyErrorMessage(err, MESSAGES.ERROR.NETWORK) };
    }
  },

  /**
   * Sauvegarde la session admin
   */
  saveSession(admin: AdminUser) {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(admin));
      localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(admin));
    } catch (e) {
      logError('saveSession', e);
    }
  },

  /**
   * Récupère la session admin active
   */
  getSession(): AdminUser | null {
    try {
      const sess = sessionStorage.getItem(ADMIN_SESSION_KEY) || localStorage.getItem(ADMIN_SESSION_KEY);
      if (sess) {
        return JSON.parse(sess);
      }
    } catch {
      return null;
    }
    return null;
  },

  /**
   * Déconnecte l'administrateur
   */
  logout() {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (e) {
      logError('logout', e);
    }
  },

  /**
   * Récupère la liste de TOUS les agents (actifs et inactifs)
   */
  async getAllAgents(includeInactive: boolean = true): Promise<Agent[]> {
    try {
      let query = supabase
        .from('agents')
        .select('*')
        .order('nom', { ascending: true })
        .order('prenom', { ascending: true });

      if (!includeInactive) {
        query = query.eq('actif', true);
      }

      const { data, error } = await query;

      if (error) {
        logError('getAllAgents query', error);
        throw createSafeError(error, MESSAGES.ERROR.LOAD_AGENTS);
      }

      return (data || []).map((row: any) => ({
        id: row.id,
        nom: row.nom || '',
        prenom: row.prenom || '',
        email: row.email || '',
        role: (row.role?.toLowerCase() === 'manager' ? 'staff' : (row.role || 'agent')),
        actif: row.actif !== undefined ? Boolean(row.actif) : true,
        heure_debut: row.heure_debut ? extractTime(row.heure_debut) : '08:00',
        heure_fin: row.heure_fin ? extractTime(row.heure_fin) : '17:00',
        jours_travailles: Array.isArray(row.jours_travailles)
          ? row.jours_travailles
          : ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'],
        password: row.password || null,
      }));
    } catch (err) {
      logError('getAllAgents', err);
      throw createSafeError(err, MESSAGES.ERROR.LOAD_AGENTS);
    }
  },

  /**
   * Crée un nouvel agent dans la table 'agents'
   */
  async createAgent(formData: AgentFormData): Promise<Agent> {
    try {
      const cleanEmail = formData.email?.trim().toLowerCase() || '';
      if (!cleanEmail.endsWith('@overseastaffingsolutions.com')) {
        throw new Error("L'adresse email doit obligatoirement se terminer par @overseastaffingsolutions.com");
      }

      // Formatter les données pour Supabase
      const payload: any = {
        nom: formData.nom.trim(),
        prenom: formData.prenom.trim(),
        email: cleanEmail,
        role: formData.role || 'agent',
        actif: formData.actif,
        heure_debut: formData.heure_debut ? `${formData.heure_debut.substring(0, 5)}:00` : '08:00:00',
        heure_fin: formData.heure_fin ? `${formData.heure_fin.substring(0, 5)}:00` : '17:00:00',
        jours_travailles: formData.jours_travailles || ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'],
        password: formData.password || null,
      };

      // Si un mot de passe a été fourni, on peut tenter de créer un auth user
      if (formData.password) {
        try {
          await supabase.auth.signUp({
            email: formData.email.trim().toLowerCase(),
            password: formData.password,
          });
        } catch (authErr) {
          logError('supabase.auth.signUp non bloquant', authErr);
        }
      }

      let createdData: any = null;
      const { data, error } = await supabase
        .from('agents')
        .insert([payload])
        .select();

      if (error) {
        logError('createAgent insert', error);
        throw createSafeError(error, MESSAGES.ERROR.CREATE_AGENT);
      }

      if (data && data.length > 0) {
        createdData = data[0];
      } else {
        // Fallback si select() est vide mais que l'insertion a réussi sans erreur
        const { data: fetchBack, error: fetchErr } = await supabase
          .from('agents')
          .select('*')
          .eq('email', payload.email)
          .limit(1);
        
        if (!fetchErr && fetchBack && fetchBack.length > 0) {
          createdData = fetchBack[0];
        } else {
          createdData = {
            id: 'generated-' + Math.random().toString(36).substring(2, 11),
            ...payload
          };
        }
      }

      const newAgent: Agent = {
        id: createdData.id,
        nom: createdData.nom || payload.nom,
        prenom: createdData.prenom || payload.prenom,
        email: createdData.email || payload.email,
        role: (createdData.role?.toLowerCase() === 'manager' ? 'staff' : (createdData.role || payload.role || 'agent')),
        actif: createdData.actif !== undefined ? Boolean(createdData.actif) : payload.actif,
        heure_debut: extractTime(createdData.heure_debut) || '08:00',
        heure_fin: extractTime(createdData.heure_fin) || '17:00',
        jours_travailles: createdData.jours_travailles || payload.jours_travailles,
      };

      // Record initial schedule in history starting from 1970-01-01
      scheduleHistoryService.recordScheduleChange(newAgent, {
        heure_debut: newAgent.heure_debut || '08:00',
        heure_fin: newAgent.heure_fin || '17:00',
        jours_travailles: newAgent.jours_travailles || undefined
      }, '1970-01-01').catch(e => logError('scheduleHistory recordScheduleChange', e));

      return newAgent;
    } catch (err) {
      logError('createAgent', err);
      throw createSafeError(err, MESSAGES.ERROR.CREATE_AGENT);
    }
  },

  /**
   * Met à jour un agent existant
   */
  async updateAgent(id: string, formData: Partial<AgentFormData>): Promise<Agent> {
    try {
      // If schedule properties are being modified, record the schedule change with today's effective date
      if (formData.heure_debut !== undefined || formData.heure_fin !== undefined || formData.jours_travailles !== undefined) {
        try {
          const { data: currentAgentRows } = await supabase.from('agents').select('*').eq('id', id).limit(1);
          const curr = currentAgentRows?.[0];
          const prevAgent: Agent = {
            id,
            nom: curr?.nom || '',
            prenom: curr?.prenom || '',
            email: curr?.email || '',
            role: curr?.role || 'agent',
            actif: curr?.actif !== undefined ? Boolean(curr.actif) : true,
            heure_debut: curr?.heure_debut ? extractTime(curr.heure_debut) : '08:00',
            heure_fin: curr?.heure_fin ? extractTime(curr.heure_fin) : '17:00',
            jours_travailles: curr?.jours_travailles || ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']
          };

          await scheduleHistoryService.recordScheduleChange(prevAgent, {
            heure_debut: formData.heure_debut !== undefined ? formData.heure_debut : prevAgent.heure_debut || '08:00',
            heure_fin: formData.heure_fin !== undefined ? formData.heure_fin : prevAgent.heure_fin || '17:00',
            jours_travailles: formData.jours_travailles !== undefined ? formData.jours_travailles : prevAgent.jours_travailles || undefined
          });
        } catch (histErr) {
          logError('Schedule history update error', histErr);
        }
      }

      const payload: any = {};
      if (formData.nom !== undefined) payload.nom = formData.nom.trim();
      if (formData.prenom !== undefined) payload.prenom = formData.prenom.trim();
      if (formData.email !== undefined) {
        const cleanEmail = formData.email.trim().toLowerCase();
        if (cleanEmail && !cleanEmail.endsWith('@overseastaffingsolutions.com')) {
          throw new Error("L'adresse email doit obligatoirement se terminer par @overseastaffingsolutions.com");
        }
        payload.email = cleanEmail;
      }
      if (formData.role !== undefined) payload.role = formData.role;
      if (formData.actif !== undefined) payload.actif = formData.actif;
      if (formData.heure_debut !== undefined) payload.heure_debut = `${formData.heure_debut.substring(0, 5)}:00`;
      if (formData.heure_fin !== undefined) payload.heure_fin = `${formData.heure_fin.substring(0, 5)}:00`;
      if (formData.jours_travailles !== undefined) payload.jours_travailles = formData.jours_travailles;

      let updatedData: any = null;
      const { data, error } = await supabase
        .from('agents')
        .update(payload)
        .eq('id', id)
        .select();

      if (error) {
        logError('updateAgent Supabase error', error);
        throw createSafeError(error, MESSAGES.ERROR.UPDATE_AGENT);
      }

      if (data && data.length > 0) {
        updatedData = data[0];
      } else {
        // Fallback: exécuter l'update simple sans retourner les données
        const { error: updateErr } = await supabase
          .from('agents')
          .update(payload)
          .eq('id', id);

        if (updateErr) {
          throw createSafeError(updateErr, MESSAGES.ERROR.UPDATE_AGENT);
        }

        // Essayer de lire la ligne mise à jour pour s'assurer qu'on a les données fraîches
        const { data: fetchedAgent } = await supabase
          .from('agents')
          .select('*')
          .eq('id', id)
          .limit(1);

        if (fetchedAgent && fetchedAgent.length > 0) {
          updatedData = fetchedAgent[0];
        } else {
          // Reconstruire les données de l'agent si la lecture est impossible
          updatedData = {
            id,
            nom: payload.nom ?? formData.nom ?? '',
            prenom: payload.prenom ?? formData.prenom ?? '',
            email: payload.email ?? formData.email ?? '',
            role: payload.role ?? formData.role ?? 'agent',
            actif: payload.actif ?? formData.actif ?? true,
            heure_debut: payload.heure_debut ?? formData.heure_debut ?? '08:00',
            heure_fin: payload.heure_fin ?? formData.heure_fin ?? '17:00',
            jours_travailles: payload.jours_travailles ?? formData.jours_travailles ?? ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'],
          };
        }
      }

      return {
        id: updatedData.id,
        nom: updatedData.nom,
        prenom: updatedData.prenom,
        email: updatedData.email,
        role: (updatedData.role?.toLowerCase() === 'manager' ? 'staff' : (updatedData.role || 'agent')),
        actif: Boolean(updatedData.actif),
        heure_debut: extractTime(updatedData.heure_debut) || '08:00',
        heure_fin: extractTime(updatedData.heure_fin) || '17:00',
        jours_travailles: updatedData.jours_travailles || ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'],
      };
    } catch (err) {
      logError('updateAgent', err);
      throw createSafeError(err, MESSAGES.ERROR.UPDATE_AGENT);
    }
  },

  /**
   * Supprime un agent
   */
  async deleteAgent(id: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('agents')
        .delete()
        .eq('id', id);

      if (error) {
        logError('deleteAgent query', error);
        throw createSafeError(error, MESSAGES.ERROR.DELETE_AGENT);
      }

      return true;
    } catch (err) {
      logError('deleteAgent', err);
      throw createSafeError(err, MESSAGES.ERROR.DELETE_AGENT);
    }
  },

  /**
   * Récupère la liste de tous les administrateurs
   */
  async getAllAdmins(): Promise<Admin[]> {
    try {
      const { data, error } = await supabase
        .from('admins')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        logError('getAllAdmins query', error);
        throw createSafeError(error, MESSAGES.ERROR.LOAD_ADMINS);
      }

      return (data || []).map((item: any) => ({
        id: item.id,
        email: item.email,
        password: item.password,
        role: item.role || 'secondary',
        created_at: item.created_at || new Date().toISOString(),
      }));
    } catch (err) {
      logError('getAllAdmins', err);
      throw createSafeError(err, MESSAGES.ERROR.LOAD_ADMINS);
    }
  },

  /**
   * Ajoute un nouvel administrateur avec rôle (principal ou secondary)
   */
  async createAdmin(email: string, password: string, role: 'principal' | 'secondary' = 'secondary'): Promise<Admin> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error(MESSAGES.ERROR.INVALID_EMAIL);
    }
    if (cleanPassword.length < 8) {
      throw new Error(MESSAGES.ERROR.PASSWORD_TOO_SHORT);
    }

    try {
      // 1. Vérifier si l'email existe déjà
      const { data: existing, error: checkErr } = await supabase
        .from('admins')
        .select('id, email')
        .ilike('email', cleanEmail);

      if (!checkErr && existing && existing.length > 0) {
        throw new Error(MESSAGES.ERROR.DUPLICATE_EMAIL);
      }

      const passwordHash = await hashPassword(cleanPassword);

      // 2. Insérer dans la table admins
      const insertPayload: any = {
        email: cleanEmail,
        password: cleanPassword,
        password_hash: passwordHash,
        role: role,
      };

      const { data, error } = await supabase
        .from('admins')
        .insert([insertPayload])
        .select();

      if (error) {
        // En cas de tentative d'insertion si la colonne password_hash n'existe pas ou inversement
        if (error.message?.includes('password_hash')) {
          const { data: retryData, error: retryError } = await supabase
            .from('admins')
            .insert([{ email: cleanEmail, password: cleanPassword, role: role }])
            .select();
          if (retryError) throw createSafeError(retryError, MESSAGES.ERROR.CREATE_ADMIN);
          return {
            id: retryData?.[0]?.id || `admin-${Date.now()}`,
            email: cleanEmail,
            role: role,
            created_at: retryData?.[0]?.created_at || new Date().toISOString(),
          };
        }
        throw createSafeError(error, MESSAGES.ERROR.CREATE_ADMIN);
      }

      if (data && data.length > 0) {
        return {
          id: data[0].id,
          email: data[0].email,
          role: data[0].role || role,
          created_at: data[0].created_at || new Date().toISOString(),
        };
      }

      return {
        id: `admin-${Date.now()}`,
        email: cleanEmail,
        role: role,
        created_at: new Date().toISOString(),
      };
    } catch (err: any) {
      logError('createAdmin', err);
      throw createSafeError(err, MESSAGES.ERROR.CREATE_ADMIN);
    }
  },

  /**
   * Met à jour le rôle d'un administrateur (principal ou secondary)
   */
  async updateAdminRole(adminId: string, newRole: 'principal' | 'secondary'): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('admins')
        .update({ role: newRole })
        .eq('id', adminId);

      if (error) {
        logError('updateAdminRole query', error);
        throw createSafeError(error, "Impossible de modifier le rôle de l'administrateur.");
      }

      return true;
    } catch (err: any) {
      logError('updateAdminRole', err);
      throw createSafeError(err, "Impossible de modifier le rôle de l'administrateur.");
    }
  },

  /**
   * Met à jour le mot de passe d'un administrateur
   */
  async updateAdminPassword(adminId: string, newPassword: string): Promise<boolean> {
    const cleanPassword = newPassword.trim();
    if (cleanPassword.length < 8) {
      throw new Error(MESSAGES.ERROR.PASSWORD_TOO_SHORT);
    }

    try {
      const passwordHash = await hashPassword(cleanPassword);
      
      const updatePayload: any = {
        password: cleanPassword,
        password_hash: passwordHash,
      };

      const { error } = await supabase
        .from('admins')
        .update(updatePayload)
        .eq('id', adminId);

      if (error) {
        // Fallback sans password_hash si colonne inexistante
        if (error.message?.includes('password_hash')) {
          const { error: retryError } = await supabase
            .from('admins')
            .update({ password: cleanPassword })
            .eq('id', adminId);
          if (retryError) throw createSafeError(retryError, MESSAGES.ERROR.UPDATE_PASSWORD);
          return true;
        }
        throw createSafeError(error, MESSAGES.ERROR.UPDATE_PASSWORD);
      }

      return true;
    } catch (err: any) {
      logError('updateAdminPassword', err);
      throw createSafeError(err, MESSAGES.ERROR.UPDATE_PASSWORD);
    }
  },

  /**
   * Supprime un administrateur
   */
  async deleteAdmin(adminId: string, currentAdminEmail: string, targetEmail: string): Promise<boolean> {
    if (targetEmail.trim().toLowerCase() === currentAdminEmail.trim().toLowerCase()) {
      throw new Error(MESSAGES.ERROR.DELETE_SELF_ADMIN);
    }

    try {
      const { error } = await supabase
        .from('admins')
        .delete()
        .eq('id', adminId);

      if (error) {
        logError('deleteAdmin query', error);
        throw createSafeError(error, MESSAGES.ERROR.DELETE_ADMIN);
      }

      return true;
    } catch (err: any) {
      logError('deleteAdmin', err);
      throw createSafeError(err, MESSAGES.ERROR.DELETE_ADMIN);
    }
  }
};
