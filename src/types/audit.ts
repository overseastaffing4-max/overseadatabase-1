// src/types/audit.ts

export type AuditLogAction =
  | 'login'
  | 'logout'
  | 'create_agent'
  | 'update_agent'
  | 'toggle_agent_status'
  | 'delete_agent'
  | 'approve_correction'
  | 'reject_correction'
  | 'create_admin'
  | 'update_admin_password'
  | 'delete_admin';

export interface AuditLog {
  id: string | number;
  admin_id?: string | null;
  admin_email: string;
  action: AuditLogAction | string;
  details: Record<string, any> | null;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface AuditFilters {
  action: string;
  adminEmail: string;
  startDate: string;
  endDate: string;
  searchQuery?: string;
}

export interface ActionLabelOption {
  value: string;
  label: string;
  badgeBg: string;
  badgeText: string;
  iconType: 'login' | 'logout' | 'create' | 'update' | 'delete' | 'toggle' | 'approve' | 'reject' | 'all';
}
