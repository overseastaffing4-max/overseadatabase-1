// src/services/emailHistoryService.ts
import { supabase } from './supabase';

export interface EmailHistoryItem {
  id: string;
  action_type: string;
  action_description: string | null;
  email_id: string | null;
  organisation: string | null;
  contact_name: string | null;
  email_address: string | null;
  admin_email: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface EmailHistoryFilters {
  searchQuery?: string;
  actionType?: string;
  adminFilter?: string;
  dateFilter?: string;
  page?: number;
  pageSize?: number;
}

export const emailHistoryService = {
  async logAction(payload: {
    action_type: string;
    action_description: string;
    email_id?: string | null;
    organisation?: string | null;
    contact_name?: string | null;
    email_address?: string | null;
    admin_email?: string | null;
    ip_address?: string | null;
  }): Promise<void> {
    try {
      const { error } = await supabase.from('email_history').insert({
        action_type: payload.action_type,
        action_description: payload.action_description,
        email_id: payload.email_id || null,
        organisation: payload.organisation || null,
        contact_name: payload.contact_name || null,
        email_address: payload.email_address || null,
        admin_email: payload.admin_email || null,
        ip_address: payload.ip_address || '127.0.0.1',
      });
      if (error) throw error;
    } catch (err) {
      console.warn('Erreur emailHistoryService.logAction:', err);
    }
  },

  async getLogs(filters: EmailHistoryFilters): Promise<{ logs: EmailHistoryItem[]; total: number }> {
    const {
      searchQuery = '',
      actionType = 'all',
      adminFilter = 'all',
      dateFilter = '',
      page = 1,
      pageSize = 12,
    } = filters;

    try {
      let query = supabase
        .from('email_history')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (adminFilter && adminFilter !== 'all') {
        query = query.eq('admin_email', adminFilter);
      }

      if (actionType && actionType !== 'all') {
        query = query.eq('action_type', actionType);
      }

      if (dateFilter) {
        const start = `${dateFilter}T00:00:00.000Z`;
        const end = `${dateFilter}T23:59:59.999Z`;
        query = query.gte('created_at', start).lte('created_at', end);
      }

      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.trim();
        query = query.or(
          `organisation.ilike.%${q}%,contact_name.ilike.%${q}%,email_address.ilike.%${q}%,admin_email.ilike.%${q}%,action_description.ilike.%${q}%`
        );
      }

      query = query.range((page - 1) * pageSize, page * pageSize - 1);

      const { data, count, error } = await query;
      if (error) throw error;

      return {
        logs: (data || []) as EmailHistoryItem[],
        total: count || 0,
      };
    } catch (err) {
      console.warn('Erreur emailHistoryService.getLogs:', err);
      return { logs: [], total: 0 };
    }
  },
};
