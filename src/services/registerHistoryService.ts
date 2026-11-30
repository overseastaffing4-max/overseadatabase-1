// src/services/registerHistoryService.ts
import { supabase } from '../lib/supabase';
import { RegisterHistoryItem } from '../types/registerSettings';

export interface LogActionParams {
  action_type: string;
  action_description: string;
  employee_id?: string | null;
  employee_name?: string | null;
  employee_email?: string | null;
  admin_id?: string | null;
  admin_email?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, any> | null;
}

export interface GetLogsFilters {
  searchQuery?: string;
  actionType?: string;
  dateFilter?: string;
  employeeId?: string;
  adminFilter?: string;
  page?: number;
  pageSize?: number;
}

const LOCAL_LOGS_KEY = 'register_history_fallback_logs';

export const registerHistoryService = {
  /**
   * Log an action in register_history table or RPC function
   */
  async logAction(params: LogActionParams): Promise<string | null> {
    const adminEmail = params.admin_email || 'admin@overseastaffing.com';
    const userAgent = typeof window !== 'undefined' ? window.navigator.userAgent : 'Unknown Browser';

    const payload = {
      p_action_type: params.action_type,
      p_action_description: params.action_description,
      p_employee_id: params.employee_id || null,
      p_employee_name: params.employee_name || null,
      p_employee_email: params.employee_email || null,
      p_admin_id: params.admin_id || null,
      p_admin_email: adminEmail,
      p_ip_address: params.ip_address || '127.0.0.1',
      p_user_agent: params.user_agent || userAgent,
      p_metadata: params.metadata || {},
    };

    try {
      // 1. Try PostgreSQL RPC
      const { data: rpcData, error: rpcError } = await supabase.rpc('log_register_action', payload);
      if (!rpcError && rpcData) {
        return String(rpcData);
      }
    } catch {
      // Fallback if RPC does not exist
    }

    try {
      // 2. Try direct table insert
      const insertData = {
        action_type: params.action_type,
        action_description: params.action_description,
        employee_id: params.employee_id || null,
        employee_name: params.employee_name || null,
        employee_email: params.employee_email || null,
        admin_id: params.admin_id || null,
        admin_email: adminEmail,
        ip_address: params.ip_address || '127.0.0.1',
        user_agent: params.user_agent || userAgent,
        metadata: params.metadata || {},
        created_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('register_history')
        .insert([insertData])
        .select('id')
        .single();

      if (!error && data?.id) {
        return data.id;
      }
    } catch (err) {
      console.warn('Erreur insertion register_history Supabase:', err);
    }

    // 3. Fallback to localStorage for resilient operation
    try {
      const existingRaw = localStorage.getItem(LOCAL_LOGS_KEY);
      const existing: RegisterHistoryItem[] = existingRaw ? JSON.parse(existingRaw) : [];
      const newLog: RegisterHistoryItem = {
        id: 'local-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        action_type: params.action_type,
        action_description: params.action_description,
        employee_id: params.employee_id || null,
        employee_name: params.employee_name || null,
        employee_email: params.employee_email || null,
        admin_id: params.admin_id || null,
        admin_email: adminEmail,
        ip_address: params.ip_address || '127.0.0.1',
        user_agent: params.user_agent || userAgent,
        metadata: params.metadata || {},
        created_at: new Date().toISOString(),
      };
      existing.unshift(newLog);
      localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(existing.slice(0, 200)));
      return newLog.id;
    } catch (e) {
      console.error('Failed storing local fallback log:', e);
      return null;
    }
  },

  /**
   * Fetch logs from register_history with optional filters and pagination
   */
  async getLogs(filters: GetLogsFilters = {}): Promise<{ logs: RegisterHistoryItem[]; total: number }> {
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 15;
    const fromIndex = (page - 1) * pageSize;
    const toIndex = fromIndex + pageSize - 1;

    try {
      let query = supabase
        .from('register_history')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (filters.actionType && filters.actionType !== 'all') {
        query = query.eq('action_type', filters.actionType);
      }

      if (filters.employeeId) {
        query = query.eq('employee_id', filters.employeeId);
      }

      if (filters.adminFilter && filters.adminFilter !== 'all') {
        query = query.eq('admin_email', filters.adminFilter);
      }

      if (filters.dateFilter) {
        // Simple YYYY-MM-DD match
        query = query.gte('created_at', `${filters.dateFilter}T00:00:00`).lte('created_at', `${filters.dateFilter}T23:59:59`);
      }

      const { data, error, count } = await query.range(fromIndex, toIndex);

      if (!error && data) {
        let filteredData = data as RegisterHistoryItem[];

        if (filters.searchQuery && filters.searchQuery.trim()) {
          const q = filters.searchQuery.toLowerCase().trim();
          filteredData = filteredData.filter((log) => {
            return (
              (log.employee_name && log.employee_name.toLowerCase().includes(q)) ||
              (log.employee_email && log.employee_email.toLowerCase().includes(q)) ||
              (log.admin_email && log.admin_email.toLowerCase().includes(q)) ||
              (log.action_description && log.action_description.toLowerCase().includes(q)) ||
              (log.action_type && log.action_type.toLowerCase().includes(q))
            );
          });
        }

        return {
          logs: filteredData,
          total: count ?? filteredData.length,
        };
      }
    } catch (err) {
      console.warn('Impossible de charger register_history depuis Supabase:', err);
    }

    // Fallback: local storage logs
    try {
      const existingRaw = localStorage.getItem(LOCAL_LOGS_KEY);
      let logs: RegisterHistoryItem[] = existingRaw ? JSON.parse(existingRaw) : [];

      if (filters.actionType && filters.actionType !== 'all') {
        logs = logs.filter((l) => l.action_type === filters.actionType);
      }

      if (filters.searchQuery && filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase().trim();
        logs = logs.filter((log) => {
          return (
            (log.employee_name && log.employee_name.toLowerCase().includes(q)) ||
            (log.employee_email && log.employee_email.toLowerCase().includes(q)) ||
            (log.admin_email && log.admin_email.toLowerCase().includes(q)) ||
            (log.action_description && log.action_description.toLowerCase().includes(q))
          );
        });
      }

      const total = logs.length;
      const paginated = logs.slice(fromIndex, fromIndex + pageSize);

      return { logs: paginated, total };
    } catch (e) {
      return { logs: [], total: 0 };
    }
  },
};
