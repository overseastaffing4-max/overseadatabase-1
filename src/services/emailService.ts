// src/services/emailService.ts
import { supabase } from './supabase';
import { emailHistoryService } from './emailHistoryService';

export interface EmailRecord {
  id: string;
  nom: string | null;
  organisation: string | null;
  email: string | null;
  message: string | null;
  created_at: string;
}

export interface EmailStats {
  total: number;
  today: number;
  todayTarget: number;
  thisWeek: number;
  thisMonth: number;
  uniqueOrganizations: number;
}

export const emailService = {
  async getAllEmails(): Promise<EmailRecord[]> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async getEmailById(id: string): Promise<EmailRecord | null> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .eq('id', id)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return data;
  },

  async createEmail(data: Partial<EmailRecord>, adminEmail?: string): Promise<EmailRecord> {
    const { data: created, error } = await supabase
      .from('emails')
      .insert({
        nom: data.nom || null,
        organisation: data.organisation || null,
        email: data.email || null,
        message: data.message || null,
      })
      .select()
      .single();
    if (error) throw error;

    try {
      await emailHistoryService.logAction({
        action_type: 'email_create',
        action_description: `Création email pour ${created.organisation || 'organisation'}`,
        email_id: created.id,
        organisation: created.organisation,
        contact_name: created.nom,
        email_address: created.email,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log createEmail:', e);
    }

    return created;
  },

  async updateEmail(id: string, data: Partial<EmailRecord>, adminEmail?: string): Promise<EmailRecord> {
    const { data: updated, error } = await supabase
      .from('emails')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;

    try {
      await emailHistoryService.logAction({
        action_type: 'email_update',
        action_description: `Modification email pour ${updated.organisation || 'organisation'}`,
        email_id: updated.id,
        organisation: updated.organisation,
        contact_name: updated.nom,
        email_address: updated.email,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log updateEmail:', e);
    }

    return updated;
  },

  async deleteEmail(id: string, adminEmail?: string): Promise<void> {
    const oldEmail = await this.getEmailById(id);

    const { error } = await supabase
      .from('emails')
      .delete()
      .eq('id', id);
    if (error) throw error;

    try {
      await emailHistoryService.logAction({
        action_type: 'email_delete',
        action_description: `Suppression email pour ${oldEmail?.organisation || 'organisation'}`,
        email_id: id,
        organisation: oldEmail?.organisation || null,
        contact_name: oldEmail?.nom || null,
        email_address: oldEmail?.email || null,
        admin_email: adminEmail || null,
      });
    } catch (e) {
      console.warn('Erreur log deleteEmail:', e);
    }
  },

  async getStats(): Promise<EmailStats> {
    const [emailsRes, siteRes] = await Promise.all([
      supabase.from('emails').select('*'),
      supabase.from('site').select('email_daily_target').eq('id', 1).maybeSingle(),
    ]);

    const emails = emailsRes.data;
    const total = emails?.length || 0;

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    const today = (emails || []).filter(e => {
      if (!e.created_at) return false;
      const d = new Date(e.created_at);
      const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return localDate === todayStr;
    }).length;

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const thisWeek = (emails || []).filter(e => {
      if (!e.created_at) return false;
      return new Date(e.created_at) >= sevenDaysAgo;
    }).length;

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonth = (emails || []).filter(e => {
      if (!e.created_at) return false;
      return new Date(e.created_at) >= startOfMonth;
    }).length;

    const uniqueOrganizations = new Set(
      (emails || []).map(e => e.organisation).filter(Boolean)
    ).size;

    const todayTarget = siteRes.data?.email_daily_target || 50;

    return {
      total,
      today,
      todayTarget,
      thisWeek,
      thisMonth,
      uniqueOrganizations,
    };
  },
};
