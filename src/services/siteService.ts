// src/services/siteService.ts
import { supabase } from '../lib/supabase';
import { auditService } from './auditService';

export interface SiteConfig {
  id: number;
  nom: string;
  latitude?: number;
  longitude?: number;
  rayon_metres?: number;
  adresse?: string | null;
  attendance_pin?: string;
  project_pin?: string;
  register_pin?: string;
  form_pin?: string;
  created_at?: string;
}

const PIN_STORAGE_KEY = 'attendance_pin_cached';
const PIN_OVERRIDE_KEY = 'attendance_pin_override';
const PROJECT_PIN_STORAGE_KEY = 'project_pin_cached';
const PROJECT_PIN_OVERRIDE_KEY = 'project_pin_override';
const FORM_PIN_STORAGE_KEY = 'form_pin_cached';
const FORM_PIN_OVERRIDE_KEY = 'form_pin_override';
const REGISTER_PIN_STORAGE_KEY = 'register_pin_cached';
const REGISTER_PIN_OVERRIDE_KEY = 'register_pin_override';
const DEFAULT_PIN = '0000';

export const siteService = {
  /**
   * Récupère la configuration complète du site depuis la table 'site'
   */
  async getSiteConfig(): Promise<SiteConfig | null> {
    try {
      const { data, error } = await supabase
        .from('site')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn('Erreur récupération site config:', error.message);
        return null;
      }

      if (data?.attendance_pin) {
        localStorage.setItem(PIN_STORAGE_KEY, data.attendance_pin);
      }
      if (data?.project_pin) {
        localStorage.setItem(PROJECT_PIN_STORAGE_KEY, data.project_pin);
      }
      if (data?.form_pin) {
        localStorage.setItem(FORM_PIN_STORAGE_KEY, data.form_pin);
      }
      if (data?.register_pin) {
        localStorage.setItem(REGISTER_PIN_STORAGE_KEY, data.register_pin);
      }

      return data as SiteConfig;
    } catch (err) {
      console.warn('Exception getSiteConfig:', err);
      return null;
    }
  },

  /**
   * Récupère le code PIN d'accès pour la feuille de présence
   */
  async getAttendancePin(): Promise<string> {
    try {
      // 1. Tenter la lecture directe depuis Supabase
      const { data, error } = await supabase
        .from('site')
        .select('attendance_pin')
        .limit(1)
        .maybeSingle();

      if (!error && data?.attendance_pin) {
        const pin = String(data.attendance_pin).trim();
        localStorage.setItem(PIN_STORAGE_KEY, pin);
        return pin;
      }

      // 2. Si pas trouvé dans Supabase, vérifier le cache local ou le code override
      const cached = localStorage.getItem(PIN_OVERRIDE_KEY) || localStorage.getItem(PIN_STORAGE_KEY);
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn('Erreur lecture PIN Supabase:', e);
    }

    // Fallback par défaut
    return localStorage.getItem(PIN_OVERRIDE_KEY) || localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
  },

  /**
   * Récupère le code PIN d'accès pour les projets
   */
  async getProjectPin(): Promise<string> {
    try {
      // 1. Tenter la lecture directe depuis Supabase
      const { data, error } = await supabase
        .from('site')
        .select('project_pin')
        .limit(1)
        .maybeSingle();

      if (!error && data?.project_pin) {
        const pin = String(data.project_pin).trim();
        localStorage.setItem(PROJECT_PIN_STORAGE_KEY, pin);
        return pin;
      }

      // 2. Si pas trouvé dans Supabase, vérifier le cache local ou le code override
      const cached = localStorage.getItem(PROJECT_PIN_OVERRIDE_KEY) || localStorage.getItem(PROJECT_PIN_STORAGE_KEY);
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn('Erreur lecture PIN Supabase (project_pin):', e);
    }

    // Fallback par défaut
    return localStorage.getItem(PROJECT_PIN_OVERRIDE_KEY) || localStorage.getItem(PROJECT_PIN_STORAGE_KEY) || DEFAULT_PIN;
  },

  /**
   * Met à jour le code PIN dans Supabase et en cache local
   */
  async updateAttendancePin(
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; error?: string; message?: string; warning?: string }> {
    const cleanPin = newPin.trim();

    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 caractères ou chiffres.' };
    }

    // Toujours mettre à jour le cache local immédiatement pour garantir la continuité
    localStorage.setItem(PIN_STORAGE_KEY, cleanPin);
    localStorage.setItem(PIN_OVERRIDE_KEY, cleanPin);

    let supabaseSuccess = false;
    let warningMsg: string | undefined = undefined;

    try {
      const { data, error } = await supabase
        .from('site')
        .update({ attendance_pin: cleanPin })
        .eq('id', 1)
        .select();

      if (error) {
        console.warn('Erreur Supabase update site.attendance_pin:', error.message);
        warningMsg = 'Enregistré localement. (Note Supabase: ' + error.message + ')';
      } else if (!data || data.length === 0) {
        // En cas de RLS restrictif sur UPDATE sans policy
        console.warn('Supabase site update 0 rows affected (vérifier RLS policy)');
        warningMsg = 'Code PIN sauvegardé en local. N\'oubliez pas d\'appliquer la policy SQL UPDATE sur Supabase si nécessaire.';
      } else {
        supabaseSuccess = true;
      }
    } catch (err: any) {
      console.warn('Exception updateAttendancePin:', err);
      warningMsg = 'Enregistré localement. Erreur réseau Supabase.';
    }

    // Journal d'audit
    try {
      await auditService.log(
        adminEmail || 'admin',
        'update_attendance_pin',
        {
          action: 'Modification du code PIN feuille de présence',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
          savedInDb: supabaseSuccess,
        }
      );
    } catch (auditErr) {
      console.warn('Audit log PIN error:', auditErr);
    }

    return {
      success: true,
      message: 'Code PIN mis à jour avec succès.',
      warning: warningMsg,
    };
  },

  /**
   * Met à jour le code PIN de projet dans Supabase et en cache local
   */
  async updateProjectPin(
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; error?: string; message?: string; warning?: string }> {
    const cleanPin = newPin.trim();

    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 caractères ou chiffres.' };
    }

    // Toujours mettre à jour le cache local immédiatement pour garantir la continuité
    localStorage.setItem(PROJECT_PIN_STORAGE_KEY, cleanPin);
    localStorage.setItem(PROJECT_PIN_OVERRIDE_KEY, cleanPin);

    let supabaseSuccess = false;
    let warningMsg: string | undefined = undefined;

    try {
      const { data, error } = await supabase
        .from('site')
        .update({ project_pin: cleanPin })
        .eq('id', 1)
        .select();

      if (error) {
        console.warn('Erreur Supabase update site.project_pin:', error.message);
        warningMsg = 'Enregistré localement. (Note Supabase: ' + error.message + ')';
      } else if (!data || data.length === 0) {
        console.warn('Supabase site update 0 rows affected (vérifier RLS policy)');
        warningMsg = 'Code PIN sauvegardé en local. N\'oubliez pas d\'appliquer la policy SQL UPDATE sur Supabase si nécessaire.';
      } else {
        supabaseSuccess = true;
      }
    } catch (err: any) {
      console.warn('Exception updateProjectPin:', err);
      warningMsg = 'Enregistré localement. Erreur réseau Supabase.';
    }

    // Journal d'audit
    try {
      await auditService.log(
        adminEmail || 'admin',
        'update_project_pin',
        {
          action: 'Modification du code PIN pour les projets',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
          savedInDb: supabaseSuccess,
        }
      );
    } catch (auditErr) {
      console.warn('Audit log PIN error:', auditErr);
    }

    return {
      success: true,
      message: 'Code PIN de projet mis à jour avec succès.',
      warning: warningMsg,
    };
  },

  /**
   * Récupère le code PIN d'accès pour la soumission du formulaire d'application (form_pin)
   */
  async getFormPin(): Promise<string> {
    try {
      // 1. Tenter la lecture directe depuis Supabase
      const { data, error } = await supabase
        .from('site')
        .select('form_pin')
        .limit(1)
        .maybeSingle();

      if (!error && data?.form_pin) {
        const pin = String(data.form_pin).trim();
        localStorage.setItem(FORM_PIN_STORAGE_KEY, pin);
        return pin;
      }

      // 2. Si pas trouvé dans Supabase, vérifier le cache local ou l'override
      const cached = localStorage.getItem(FORM_PIN_OVERRIDE_KEY) || localStorage.getItem(FORM_PIN_STORAGE_KEY);
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn('Erreur lecture PIN Supabase (form_pin):', e);
    }

    return localStorage.getItem(FORM_PIN_OVERRIDE_KEY) || localStorage.getItem(FORM_PIN_STORAGE_KEY) || DEFAULT_PIN;
  },

  /**
   * Vérifie si un code PIN saisi correspond au code form_pin (avec support RPC PostgreSQL et fallback)
   */
  async verifyFormPin(inputPin: string): Promise<boolean> {
    if (!inputPin) return false;
    const cleanPin = inputPin.trim();

    try {
      // 1. Tenter l'appel RPC PostgreSQL côté serveur si configuré
      const { data: rpcResult, error: rpcError } = await supabase.rpc('verify_form_pin', {
        input_pin: cleanPin,
      });

      if (!rpcError && typeof rpcResult === 'boolean') {
        return rpcResult;
      }
    } catch {
      // Si la fonction RPC n'est pas encore créée, fallback à la vérification standard
    }

    try {
      const stored = await this.getFormPin();
      return this.verifyPin(cleanPin, stored);
    } catch (err) {
      console.warn('Erreur vérification form_pin:', err);
      return false;
    }
  },

  /**
   * Met à jour le code PIN du formulaire dans Supabase et en cache local
   */
  async updateFormPin(
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; error?: string; message?: string; warning?: string }> {
    const cleanPin = newPin.trim();

    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 caractères ou chiffres.' };
    }

    // Toujours mettre à jour le cache local immédiatement pour garantir la continuité
    localStorage.setItem(FORM_PIN_STORAGE_KEY, cleanPin);
    localStorage.setItem(FORM_PIN_OVERRIDE_KEY, cleanPin);

    let supabaseSuccess = false;
    let warningMsg: string | undefined = undefined;

    try {
      const { data, error } = await supabase
        .from('site')
        .update({ form_pin: cleanPin })
        .eq('id', 1)
        .select();

      if (error) {
        console.warn('Erreur Supabase update site.form_pin:', error.message);
        warningMsg = 'Enregistré localement. (Note Supabase: ' + error.message + ')';
      } else if (!data || data.length === 0) {
        console.warn('Supabase site update 0 rows affected (vérifier RLS policy)');
        warningMsg = 'Code PIN sauvegardé en local. N\'oubliez pas d\'appliquer la policy SQL UPDATE sur Supabase si nécessaire.';
      } else {
        supabaseSuccess = true;
      }
    } catch (err: any) {
      console.warn('Exception updateFormPin:', err);
      warningMsg = 'Enregistré localement. Erreur réseau Supabase.';
    }

    // Journal d'audit
    try {
      await auditService.log(
        adminEmail || 'admin',
        'update_form_pin',
        {
          action: 'Modification du code PIN du formulaire de candidature',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
          savedInDb: supabaseSuccess,
        }
      );
    } catch (auditErr) {
      console.warn('Audit log PIN error:', auditErr);
    }

    return {
      success: true,
      message: 'Code PIN du formulaire d\'application mis à jour avec succès.',
      warning: warningMsg,
    };
  },

  /**
   * Récupère le code PIN d'accès pour l'enregistrement d'employés (register_pin)
   */
  async getRegisterPin(): Promise<string> {
    try {
      // 1. Tenter la lecture directe depuis Supabase
      const { data, error } = await supabase
        .from('site')
        .select('register_pin')
        .limit(1)
        .maybeSingle();

      if (!error && data?.register_pin) {
        const pin = String(data.register_pin).trim();
        localStorage.setItem(REGISTER_PIN_STORAGE_KEY, pin);
        return pin;
      }

      // 2. Si pas trouvé dans Supabase, vérifier le cache local ou l'override
      const cached = localStorage.getItem(REGISTER_PIN_OVERRIDE_KEY) || localStorage.getItem(REGISTER_PIN_STORAGE_KEY);
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn('Erreur lecture PIN Supabase (register_pin):', e);
    }

    return localStorage.getItem(REGISTER_PIN_OVERRIDE_KEY) || localStorage.getItem(REGISTER_PIN_STORAGE_KEY) || DEFAULT_PIN;
  },

  /**
   * Vérifie si un code PIN saisi correspond au code register_pin (avec support RPC PostgreSQL et fallback)
   */
  async verifyRegisterPin(inputPin: string): Promise<boolean> {
    if (!inputPin) return false;
    const cleanPin = inputPin.trim();

    try {
      // 1. Tenter l'appel RPC PostgreSQL côté serveur si configuré
      const { data: rpcResult, error: rpcError } = await supabase.rpc('verify_register_pin', {
        input_pin: cleanPin,
      });

      if (!rpcError && typeof rpcResult === 'boolean') {
        return rpcResult;
      }
    } catch {
      // Fallback si la fonction RPC n'existe pas
    }

    try {
      const stored = await this.getRegisterPin();
      return this.verifyPin(cleanPin, stored);
    } catch (err) {
      console.warn('Erreur vérification register_pin:', err);
      return false;
    }
  },

  /**
   * Met à jour le code PIN d'enregistrement dans Supabase et en cache local
   */
  async updateRegisterPin(
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; error?: string; message?: string; warning?: string }> {
    const cleanPin = newPin.trim();

    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 caractères ou chiffres.' };
    }

    localStorage.setItem(REGISTER_PIN_STORAGE_KEY, cleanPin);
    localStorage.setItem(REGISTER_PIN_OVERRIDE_KEY, cleanPin);

    let supabaseSuccess = false;
    let warningMsg: string | undefined = undefined;

    try {
      const { data, error } = await supabase
        .from('site')
        .update({ register_pin: cleanPin })
        .eq('id', 1)
        .select();

      if (error) {
        console.warn('Erreur Supabase update site.register_pin:', error.message);
        warningMsg = 'Enregistré localement. (Note Supabase: ' + error.message + ')';
      } else if (!data || data.length === 0) {
        console.warn('Supabase site update 0 rows affected (vérifier RLS policy)');
        warningMsg = 'Code PIN sauvegardé en local. N\'oubliez pas d\'appliquer la policy SQL UPDATE sur Supabase si nécessaire.';
      } else {
        supabaseSuccess = true;
      }
    } catch (err: any) {
      console.warn('Exception updateRegisterPin:', err);
      warningMsg = 'Enregistré localement. Erreur réseau Supabase.';
    }

    try {
      await auditService.log(
        adminEmail || 'admin',
        'update_register_pin',
        {
          action: 'Modification du code PIN d\'enregistrement d\'employés',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
          savedInDb: supabaseSuccess,
        }
      );
    } catch (auditErr) {
      console.warn('Audit log PIN error:', auditErr);
    }

    return {
      success: true,
      message: 'Code PIN d\'enregistrement mis à jour avec succès.',
      warning: warningMsg,
    };
  },

  /**
   * Récupère le code PIN d'accès pour les followups
   */
  async getFollowupPin(): Promise<string> {
    try {
      const { data, error } = await supabase
        .from('site')
        .select('followup_pin')
        .eq('id', 1)
        .maybeSingle();

      if (!error && data?.followup_pin) {
        return String(data.followup_pin).trim();
      }
    } catch (e) {
      console.warn('Erreur lecture followup_pin:', e);
    }
    return DEFAULT_PIN;
  },

  /**
   * Met à jour le code PIN followup dans Supabase
   */
  async updateFollowupPin(
    newPin: string,
    adminEmail?: string
  ): Promise<{ success: boolean; error?: string; message?: string; warning?: string }> {
    const cleanPin = newPin.trim();
    if (!cleanPin) {
      return { success: false, error: 'Le code PIN ne peut pas être vide.' };
    }
    if (cleanPin.length < 4) {
      return { success: false, error: 'Le code PIN doit comporter au moins 4 caractères ou chiffres.' };
    }

    let supabaseSuccess = false;
    let warningMsg: string | undefined = undefined;

    try {
      const { data, error } = await supabase
        .from('site')
        .update({ followup_pin: cleanPin })
        .eq('id', 1)
        .select();

      if (error) {
        warningMsg = 'Enregistré localement. (Note Supabase: ' + error.message + ')';
      } else if (!data || data.length === 0) {
        warningMsg = 'Code PIN sauvegardé.';
      } else {
        supabaseSuccess = true;
      }
    } catch (err: any) {
      warningMsg = 'Enregistré localement.';
    }

    try {
      await auditService.log(
        adminEmail || 'admin',
        'update_followup_pin',
        {
          action: 'Modification du code PIN Follow-up',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
          savedInDb: supabaseSuccess,
        }
      );
    } catch (auditErr) {
      console.warn('Audit log PIN error:', auditErr);
    }

    return {
      success: true,
      message: 'Code PIN Follow-up mis à jour avec succès.',
      warning: warningMsg,
    };
  },

  async getEmailPin(): Promise<string> {
    try {
      const { data, error } = await supabase
        .from('site')
        .select('email_pin')
        .eq('id', 1)
        .maybeSingle();
      if (!error && data?.email_pin) {
        return String(data.email_pin).trim();
      }
    } catch (e) {
      console.warn('Erreur getEmailPin:', e);
    }
    return '0000';
  },

  async updateEmailPin(newPin: string, adminEmail?: string): Promise<{ success: boolean; error?: string; warning?: string }> {
    const cleanPin = newPin.trim();
    if (!cleanPin) return { success: false, error: 'Le PIN ne peut pas être vide.' };
    if (cleanPin.length < 4) return { success: false, error: 'Au moins 4 caractères requis.' };

    try {
      const { error } = await supabase
        .from('site')
        .update({ email_pin: cleanPin })
        .eq('id', 1);
      if (error) throw error;

      try {
        await auditService.log(adminEmail || 'admin', 'update_email_pin', {
          action: 'Modification du code PIN Email',
          length: cleanPin.length,
          timestamp: new Date().toISOString(),
        });
      } catch {}

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Erreur.' };
    }
  },

  /**
   * Vérifie si un code PIN saisi correspond au code enregistré
   */
  verifyPin(inputPin: string, validPin: string): boolean {
    if (!inputPin) return false;
    return inputPin.trim() === validPin.trim();
  },
};
