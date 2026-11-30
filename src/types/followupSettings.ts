// src/types/followupSettings.ts

export type FollowupActionType =
  | 'followup_create'
  | 'followup_update'
  | 'followup_delete'
  | 'followup_message'
  | 'followup_assessment'
  | 'followup_interview'
  | 'followup_mark_done'
  | 'followup_pin_change';

export interface FollowupHistoryItem {
  id: string;
  created_at: string;
  action_type: FollowupActionType | string;
  action_description: string;
  followup_id?: string | null;
  organization_name?: string | null;
  person_name?: string | null;
  user_name?: string | null;
  admin_email?: string | null;
  ip_address?: string | null;
}

export interface FollowupHistoryFilters {
  searchQuery?: string;
  actionType?: string;
  dateFilter?: string;
  page?: number;
  pageSize?: number;
}

export interface FollowupHistoryResult {
  logs: FollowupHistoryItem[];
  total: number;
}
