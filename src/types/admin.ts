// src/types/admin.ts

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
  role?: 'principal' | 'secondary' | string;
  password_hash?: string;
  created_at?: string;
}

export interface Admin {
  id: string;
  email: string;
  password?: string;
  role?: 'principal' | 'secondary' | string;
  created_at: string;
}

export type AdminTab = 'users' | 'corrections' | 'admins' | 'history' | 'settings';

export interface CorrectionRequest {
  id: string | number;
  agent_id: string;
  agent_nom?: string;
  agent_prenom?: string;
  agent_email?: string;
  agent_role?: string;
  date: string;
  type: 'IN' | 'OUT';
  heure_souhaitee: string | null;
  heure_originale?: string | null;
  motif?: string;
  statut: 'EN_ATTENTE' | 'APPROUVEE' | 'REJETEE';
  commentaire_admin?: string;
  created_at?: string;
}

export interface AgentFormData {
  id?: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  actif: boolean;
  heure_debut: string;
  heure_fin: string;
  jours_travailles: string[];
  password?: string;
}
