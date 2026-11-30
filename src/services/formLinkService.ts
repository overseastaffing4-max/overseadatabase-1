// src/services/formLinkService.ts
import { supabase } from '../lib/supabase';

export const FORM_BASE_DOMAIN = 'https://overseadatabase.netlify.app';

export interface FormLinkRecord {
  id?: string;
  employee_id: string;
  activated: boolean;
  created_at?: string;
  updated_at?: string;
}

class FormLinkService {
  private cache: Map<string, boolean> = new Map();
  private isLoaded: boolean = false;
  private loadPromise: Promise<void> | null = null;

  constructor() {
    this.init();
  }

  async init(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this.fetchAllLinks();
    return this.loadPromise;
  }

  /**
   * Fetch all link statuses from the Supabase `link` table
   */
  async fetchAllLinks(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('link')
        .select('id, employee_id, activated, created_at, updated_at');

      if (error) {
        console.warn('Error querying link table from Supabase:', error.message);
        return;
      }

      if (data) {
        this.cache.clear();
        for (const row of data) {
          if (row.employee_id) {
            this.cache.set(row.employee_id, row.activated === true);
          }
        }
        this.isLoaded = true;
        window.dispatchEvent(new Event('oss-form-links-changed'));
      }
    } catch (err) {
      console.warn('Exception fetching link table:', err);
    }
  }

  /**
   * Synchronous check if a link is active (from memory cache, defaults to true)
   */
  isLinkActive(employeeId: string): boolean {
    if (!employeeId) return false;
    if (this.cache.has(employeeId)) {
      return this.cache.get(employeeId) === true;
    }
    return true; // default active
  }

  /**
   * Strict asynchronous verification against Supabase `link` table
   */
  async verifyLinkActivated(employeeId: string): Promise<boolean> {
    if (!employeeId) return false;

    try {
      const { data, error } = await supabase
        .from('link')
        .select('activated')
        .eq('employee_id', employeeId)
        .maybeSingle();

      if (error) {
        console.warn('Error checking link table in Supabase:', error.message);
        return this.isLinkActive(employeeId);
      }

      if (!data) {
        // If employee has no row in link table yet, create default active row
        const now = new Date().toISOString();
        await supabase.from('link').insert([
          { employee_id: employeeId, activated: true, created_at: now, updated_at: now }
        ]);
        this.cache.set(employeeId, true);
        return true;
      }

      const active = data.activated === true;
      this.cache.set(employeeId, active);
      return active;
    } catch (err) {
      console.warn('Exception in verifyLinkActivated:', err);
      return this.isLinkActive(employeeId);
    }
  }

  /**
   * Set activated state (true/false) for an employee in Supabase `link` table
   */
  async setLinkStatus(employeeId: string, activated: boolean): Promise<boolean> {
    if (!employeeId) return false;

    // 1. Optimistic cache update for instant UI feedback
    this.cache.set(employeeId, activated);
    window.dispatchEvent(new Event('oss-form-links-changed'));

    try {
      const now = new Date().toISOString();
      const { data: existing } = await supabase
        .from('link')
        .select('id')
        .eq('employee_id', employeeId)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('link')
          .update({
            activated: activated,
            updated_at: now,
          })
          .eq('employee_id', employeeId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('link')
          .insert([
            {
              employee_id: employeeId,
              activated: activated,
              created_at: now,
              updated_at: now,
            },
          ]);

        if (error) throw error;
      }

      return true;
    } catch (err) {
      console.error('Erreur mise à jour table link:', err);
      throw err;
    }
  }

  /**
   * Toggle link status (true <-> false) in Supabase `link` table
   */
  async toggleLink(employeeId: string): Promise<boolean> {
    const current = this.isLinkActive(employeeId);
    const target = !current;
    await this.setLinkStatus(employeeId, target);
    return target;
  }

  /**
   * Activate all links for given employees in Supabase `link` table
   */
  async activateAll(employeeIds?: string[]): Promise<void> {
    try {
      const now = new Date().toISOString();
      if (employeeIds && employeeIds.length > 0) {
        for (const id of employeeIds) {
          this.cache.set(id, true);
          await this.setLinkStatus(id, true);
        }
      } else {
        const { error } = await supabase
          .from('link')
          .update({ activated: true, updated_at: now })
          .neq('activated', true);
        if (error) throw error;
        await this.fetchAllLinks();
      }
      window.dispatchEvent(new Event('oss-form-links-changed'));
    } catch (err) {
      console.error('Erreur activateAll dans link table:', err);
    }
  }

  /**
   * Deactivate all links for given employees in Supabase `link` table
   */
  async deactivateAll(employeeIds: string[]): Promise<void> {
    try {
      const now = new Date().toISOString();
      for (const id of employeeIds) {
        this.cache.set(id, false);
      }
      window.dispatchEvent(new Event('oss-form-links-changed'));

      for (const id of employeeIds) {
        await this.setLinkStatus(id, false);
      }
    } catch (err) {
      console.error('Erreur deactivateAll dans link table:', err);
    }
  }

  /**
   * Generate canonical link path for an employee without any spaces
   * Format: /completeform/Nom=Prenom (e.g. /completeform/StHubert=LenzKervens)
   */
  generatePath(employee: { first_name?: string | null; last_name?: string | null; id?: string }): string {
    const cleanLast = (employee.last_name || '').replace(/\s+/g, '').trim();
    const cleanFirst = (employee.first_name || '').replace(/\s+/g, '').trim();
    
    if (cleanLast && cleanFirst) {
      return `/completeform/${cleanLast}=${cleanFirst}`;
    }
    if (cleanLast) {
      return `/completeform/${cleanLast}`;
    }
    if (cleanFirst) {
      return `/completeform/${cleanFirst}`;
    }
    return `/completeform/${(employee.id || 'employee').replace(/\s+/g, '')}`;
  }

  /**
   * Generate full URL with official production domain https://overseadatabase.netlify.app
   * Example: https://overseadatabase.netlify.app/completeform/StHubert=LenzKervens
   */
  generateFullUrl(employee: { first_name?: string | null; last_name?: string | null; id?: string }): string {
    const path = this.generatePath(employee);
    return `${FORM_BASE_DOMAIN}${path}`;
  }
}

export const formLinkService = new FormLinkService();
export default formLinkService;
