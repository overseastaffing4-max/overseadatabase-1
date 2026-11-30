export type SettingsTab = 'history' | 'account' | 'admins' | 'superadmin' | 'attendance_pin';

export type AdminRole = 'Admin' | 'Super Admin' | 'Supreme Admin' | 'Member' | 'member' | 'admin - 1';

export interface AdminCredential {
  id: string;
  nameUser: string;
  name?: string;
  pinCode: string;
  pin?: string;
  role?: AdminRole | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HistoryItem {
  id: string;
  nom: string;
  date: string;
  action: string;
  details: string;
  projectId?: string;
  previousState?: any;
  newState?: any;
  isReverted?: boolean;
  revertedAt?: string;
  revertedBy?: string;
}
