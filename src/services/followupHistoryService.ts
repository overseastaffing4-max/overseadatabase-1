// src/services/followupHistoryService.ts
import { supabase } from '../lib/supabase';
import {
  FollowupHistoryItem,
  FollowupHistoryFilters,
  FollowupHistoryResult,
} from '../types/followupSettings';

const LOCAL_STORAGE_KEY = 'followup_history_fallback_logs';

function getLocalLogs(): FollowupHistoryItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalLog(item: FollowupHistoryItem) {
  try {
    const existing = getLocalLogs();
    existing.unshift(item);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing.slice(0, 300)));
  } catch (e) {
    console.warn('Failed to save log to localStorage:', e);
  }
}

export const followupHistoryService = {
  /**
   * Enregistre une action dans l'historique Follow-up.
   */
  async logAction(payload: {
    action_type: string;
    action_description: string;
    followup_id?: string | null;
    organization_name?: string | null;
    person_name?: string | null;
    user_name?: string | null;
    admin_email?: string | null;
    ip_address?: string | null;
  }): Promise<void> {
    const logItem: FollowupHistoryItem = {
      id: 'local-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      action_type: payload.action_type,
      action_description: payload.action_description,
      followup_id: payload.followup_id || null,
      organization_name: payload.organization_name || null,
      person_name: payload.person_name || null,
      user_name: payload.user_name || null,
      admin_email: payload.admin_email || 'admin@overseastaffing.com',
      ip_address: payload.ip_address || '127.0.0.1',
      created_at: new Date().toISOString(),
    };

    // Always mirror to local storage for instant offline resilience
    saveLocalLog(logItem);

    // 1. Try dedicated followup_history table
    try {
      const { data, error } = await supabase
        .from('followup_history')
        .insert({
          action_type: logItem.action_type,
          action_description: logItem.action_description,
          followup_id: logItem.followup_id,
          organization_name: logItem.organization_name,
          person_name: logItem.person_name,
          user_name: logItem.user_name,
          admin_email: logItem.admin_email,
          ip_address: logItem.ip_address,
          created_at: logItem.created_at,
        })
        .select()
        .single();

      if (!error && data) {
        return;
      }
    } catch {
      // Ignore if table does not exist yet
    }

    // 2. Fallback to register_history table
    try {
      await supabase
        .from('register_history')
        .insert({
          action_type: logItem.action_type,
          action_description: logItem.action_description,
          employee_name: logItem.organization_name,
          employee_email: logItem.person_name,
          admin_email: logItem.admin_email,
          ip_address: logItem.ip_address,
          created_at: logItem.created_at,
        });
    } catch {
      // Local storage already has it
    }
  },

  /**
   * Récupère les logs paginés avec filtres.
   */
  async getLogs(filters: FollowupHistoryFilters): Promise<FollowupHistoryResult> {
    const {
      searchQuery = '',
      actionType = 'all',
      dateFilter = '',
      page = 1,
      pageSize = 12,
    } = filters;

    // 1. Try dedicated table first
    try {
      let query = supabase
        .from('followup_history')
        .select('*', { count: 'exact' });

      // Filtre par type d'action
      if (actionType && actionType !== 'all') {
        query = query.eq('action_type', actionType);
      }

      // Filtre par date
      if (dateFilter) {
        const start = `${dateFilter}T00:00:00.000Z`;
        const end = `${dateFilter}T23:59:59.999Z`;
        query = query.gte('created_at', start).lte('created_at', end);
      }

      // Filtre recherche (nom organisation, applicant, user_name, admin, description)
      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.trim();
        query = query.or(
          `organization_name.ilike.%${q}%,person_name.ilike.%${q}%,user_name.ilike.%${q}%,admin_email.ilike.%${q}%,action_description.ilike.%${q}%`
        );
      }

      // Tri + Pagination
      query = query
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      const { data, count, error } = await query;
      if (!error && data !== null) {
        const logs: FollowupHistoryItem[] = data.map((row: any) => ({
          id: row.id,
          created_at: row.created_at,
          action_type: row.action_type,
          action_description: row.action_description,
          followup_id: row.followup_id,
          organization_name: row.organization_name,
          person_name: row.person_name,
          user_name: row.user_name || null,
          admin_email: row.admin_email,
          ip_address: row.ip_address,
        }));

        // If table returned data, return it
        if (logs.length > 0 || (count !== null && count > 0)) {
          return { logs, total: count || logs.length };
        }
      }
    } catch {
      // Table doesn't exist or query failed, proceed to fallback
    }

    // 2. Fallback to register_history table
    try {
      let regQuery = supabase
        .from('register_history')
        .select('*', { count: 'exact' })
        .like('action_type', 'followup_%');

      if (actionType && actionType !== 'all') {
        regQuery = regQuery.eq('action_type', actionType);
      }

      if (dateFilter) {
        regQuery = regQuery
          .gte('created_at', `${dateFilter}T00:00:00`)
          .lte('created_at', `${dateFilter}T23:59:59`);
      }

      regQuery = regQuery
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      const { data: regData, count: regCount, error: regError } = await regQuery;

      if (!regError && regData && regData.length > 0) {
        const mappedLogs: FollowupHistoryItem[] = regData.map((row: any) => ({
          id: row.id,
          created_at: row.created_at,
          action_type: row.action_type,
          action_description: row.action_description,
          followup_id: row.employee_id,
          organization_name: row.employee_name,
          person_name: row.employee_email,
          admin_email: row.admin_email,
          ip_address: row.ip_address,
        }));

        let filtered = mappedLogs;
        if (searchQuery && searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          filtered = filtered.filter(
            (item) =>
              (item.organization_name || '').toLowerCase().includes(q) ||
              (item.person_name || '').toLowerCase().includes(q) ||
              (item.admin_email || '').toLowerCase().includes(q) ||
              (item.action_description || '').toLowerCase().includes(q)
          );
        }

        return { logs: filtered, total: regCount || filtered.length };
      }
    } catch {
      // proceed to local storage fallback
    }

    // 3. Fallback to localStorage
    const localLogs = getLocalLogs();
    let filteredLocal = localLogs;

    if (actionType && actionType !== 'all') {
      filteredLocal = filteredLocal.filter((l) => l.action_type === actionType);
    }

    if (dateFilter) {
      filteredLocal = filteredLocal.filter((l) => (l.created_at || '').startsWith(dateFilter));
    }

    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filteredLocal = filteredLocal.filter(
        (l) =>
          (l.organization_name || '').toLowerCase().includes(q) ||
          (l.person_name || '').toLowerCase().includes(q) ||
          (l.admin_email || '').toLowerCase().includes(q) ||
          (l.action_description || '').toLowerCase().includes(q)
      );
    }

    const total = filteredLocal.length;
    const paginated = filteredLocal.slice((page - 1) * pageSize, page * pageSize);

    return { logs: paginated, total };
  },
};
