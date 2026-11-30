// src/types/registerSettings.ts

export type RegisterSettingsTab = 'employee' | 'history' | 'pin' | 'admin' | 'links' | 'assessment';

export interface RegisterHistoryItem {
  id: string;
  action_type: string;
  action_description: string | null;
  employee_id?: string | null;
  employee_name?: string | null;
  employee_email?: string | null;
  admin_id?: string | null;
  admin_email?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
}

export interface SitePins {
  register_pin: string;
  form_pin: string;
}

export type PinTypeKey = 'register_pin' | 'form_pin';
