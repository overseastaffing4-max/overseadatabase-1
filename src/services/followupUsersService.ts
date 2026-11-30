// src/services/followupUsersService.ts
import { supabase } from '../lib/supabase';

export interface FollowupApplicant {
  id: string;
  email: string;
  admin_email?: string;
  applicant_name: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FollowupUsername {
  id: string;
  username: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

// Fallback data when database tables are empty or not created yet
export const DEFAULT_APPLICANTS: Omit<FollowupApplicant, 'id' | 'created_at'>[] = [
  { email: 'mikethompson@overseastaffingsolutions.com', applicant_name: 'Mike Thompson', is_active: true },
  { email: 'rodney@overseastaffingsolutions.com', applicant_name: 'Rodney Hentz Joseph', is_active: true },
  { email: 'achley@overseastaffingsolutions.com', applicant_name: 'Achley Cherie', is_active: true },
  { email: 'stanley@overseastaffingsolutions.com', applicant_name: 'Stanley Pierre Etienne', is_active: true },
  { email: 'henrysobner@overseastaffingsolutions.com', applicant_name: 'Henry Sobner', is_active: true },
];

export const DEFAULT_USERNAMES: string[] = [
  'Demo User',
  'JEAN PATRICK FRANCOIS',
  'Michel aupont',
  'Nadege Legerme',
  'MAGDALA JN SIMON',
  'Jean Thyvelt Bataille',
  'PAUL WESNY',
  'VILMONT TRISHA',
  'Christyne Dorisme',
  'Patrick Joseph',
  'Alain Icart',
  'Dexter Matador Mckinley',
  'Alain Laveaud',
  'Maccimene Jean',
  'Lumeus Roydnel',
  'Shella Delarose',
  'Stephan Philippe',
  'Jean Duken Choisil',
  'Judson Chervil',
];

const LOCAL_APPLICANTS_KEY = 'followup_local_applicants';
const LOCAL_USERNAMES_KEY = 'followup_local_usernames';

function getLocalApplicants(): FollowupApplicant[] {
  try {
    const raw = localStorage.getItem(LOCAL_APPLICANTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_APPLICANTS.map((a, idx) => ({
    id: `local-app-${idx}`,
    email: a.email,
    applicant_name: a.applicant_name,
    is_active: a.is_active,
    created_at: new Date().toISOString(),
  }));
}

function saveLocalApplicants(list: FollowupApplicant[]) {
  try {
    localStorage.setItem(LOCAL_APPLICANTS_KEY, JSON.stringify(list));
  } catch {}
}

function getLocalUsernames(): FollowupUsername[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERNAMES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_USERNAMES.map((u, idx) => ({
    id: `local-user-${idx}`,
    username: u,
    is_active: true,
    created_at: new Date().toISOString(),
  }));
}

function saveLocalUsernames(list: FollowupUsername[]) {
  try {
    localStorage.setItem(LOCAL_USERNAMES_KEY, JSON.stringify(list));
  } catch {}
}

export const followupUsersService = {
  // ==========================================
  // APPLICANTS MANAGEMENT
  // ==========================================

  async getAllApplicants(onlyActive = false): Promise<FollowupApplicant[]> {
    try {
      let query = supabase
        .from('followup_applicants')
        .select('*')
        .order('applicant_name', { ascending: true });

      if (onlyActive) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query;

      if (!error && data) {
        const normalized = data.map((item: any) => ({
          ...item,
          email: item.admin_email || item.email || '',
          admin_email: item.admin_email || item.email || '',
        }));
        if (!onlyActive && normalized.length > 0) saveLocalApplicants(normalized);
        return normalized;
      }
    } catch (err) {
      console.warn('Error fetching followup_applicants from Supabase:', err);
    }

    const localList = getLocalApplicants();
    if (onlyActive) {
      return localList.filter(a => a.is_active);
    }
    return localList;
  },

  async createApplicant(email: string, applicant_name: string): Promise<FollowupApplicant> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = applicant_name.trim();

    try {
      const { data, error } = await supabase
        .from('followup_applicants')
        .insert({
          admin_email: cleanEmail,
          applicant_name: cleanName,
          is_active: true,
        })
        .select()
        .single();

      if (!error && data) {
        const normalized: FollowupApplicant = {
          ...data,
          email: data.admin_email || cleanEmail,
          admin_email: data.admin_email || cleanEmail,
        };
        const current = getLocalApplicants().filter(a => a.email !== cleanEmail);
        current.unshift(normalized);
        saveLocalApplicants(current);
        return normalized;
      }
      if (error) {
        console.error('Supabase error inserting applicant:', error);
      }
    } catch (err) {
      console.error('Exception inserting applicant:', err);
    }

    const newItem: FollowupApplicant = {
      id: `local-app-${Date.now()}`,
      email: cleanEmail,
      admin_email: cleanEmail,
      applicant_name: cleanName,
      is_active: true,
      created_at: new Date().toISOString(),
    };

    const localList = getLocalApplicants().filter(a => a.email !== cleanEmail);
    localList.unshift(newItem);
    saveLocalApplicants(localList);
    return newItem;
  },

  async updateApplicant(id: string, updates: Partial<FollowupApplicant>): Promise<FollowupApplicant> {
    try {
      const payload: any = {};
      if (updates.email !== undefined || updates.admin_email !== undefined) {
        payload.admin_email = (updates.admin_email || updates.email || '').trim().toLowerCase();
      }
      if (updates.applicant_name !== undefined) payload.applicant_name = updates.applicant_name.trim();
      if (updates.is_active !== undefined) payload.is_active = updates.is_active;
      payload.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('followup_applicants')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (!error && data) {
        const normalized: FollowupApplicant = {
          ...data,
          email: data.admin_email || data.email || '',
          admin_email: data.admin_email || data.email || '',
        };
        const localList = getLocalApplicants().map(item => item.id === id ? normalized : item);
        saveLocalApplicants(localList);
        return normalized;
      }
      if (error) {
        console.error('Supabase error updating applicant:', error);
      }
    } catch (err) {
      console.error('Exception updating applicant:', err);
    }

    const localList = getLocalApplicants();
    const targetIndex = localList.findIndex(item => item.id === id);
    if (targetIndex !== -1) {
      localList[targetIndex] = { ...localList[targetIndex], ...updates };
      saveLocalApplicants(localList);
      return localList[targetIndex];
    }
    throw new Error('Applicant non trouvé');
  },

  async deleteApplicant(id: string): Promise<void> {
    try {
      const { error } = await supabase.from('followup_applicants').delete().eq('id', id);
      if (error) {
        console.error('Supabase error deleting applicant:', error);
      }
    } catch (err) {
      console.error('Exception deleting applicant:', err);
    }

    const localList = getLocalApplicants().filter(item => item.id !== id);
    saveLocalApplicants(localList);
  },

  async getApplicantMap(): Promise<Record<string, string>> {
    const list = await this.getAllApplicants();
    const map: Record<string, string> = {};
    list.forEach(item => {
      if (item.is_active && item.email) {
        map[item.email.trim().toLowerCase()] = item.applicant_name;
      }
    });
    return map;
  },

  // ==========================================
  // USERNAMES MANAGEMENT
  // ==========================================

  async getAllUsernames(): Promise<FollowupUsername[]> {
    try {
      const { data, error } = await supabase
        .from('followup_usernames')
        .select('*')
        .order('username', { ascending: true });

      if (!error && data) {
        if (data.length > 0) saveLocalUsernames(data);
        return data;
      }
      if (error) {
        console.warn('Supabase error fetching usernames:', error);
      }
    } catch (err) {
      console.warn('Exception fetching usernames:', err);
    }

    return getLocalUsernames();
  },

  async createUsername(username: string): Promise<FollowupUsername> {
    const cleanUsername = username.trim();

    try {
      const { data, error } = await supabase
        .from('followup_usernames')
        .insert({
          username: cleanUsername,
          is_active: true,
          display_order: 0,
        })
        .select()
        .single();

      if (!error && data) {
        const current = getLocalUsernames().filter(u => u.username.toLowerCase() !== cleanUsername.toLowerCase());
        current.unshift(data);
        saveLocalUsernames(current);
        return data;
      }
      if (error) {
        console.error('Supabase error inserting username:', error);
      }
    } catch (err) {
      console.error('Exception inserting username:', err);
    }

    const newItem: FollowupUsername = {
      id: `local-user-${Date.now()}`,
      username: cleanUsername,
      is_active: true,
      created_at: new Date().toISOString(),
    };

    const localList = getLocalUsernames().filter(u => u.username.toLowerCase() !== cleanUsername.toLowerCase());
    localList.unshift(newItem);
    saveLocalUsernames(localList);
    return newItem;
  },

  async updateUsername(id: string, updates: Partial<FollowupUsername>): Promise<FollowupUsername> {
    try {
      const payload: any = {};
      if (updates.username !== undefined) payload.username = updates.username.trim();
      if (updates.is_active !== undefined) payload.is_active = updates.is_active;
      payload.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('followup_usernames')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (!error && data) {
        const localList = getLocalUsernames().map(item => item.id === id ? data : item);
        saveLocalUsernames(localList);
        return data;
      }
      if (error) {
        console.error('Supabase error updating username:', error);
      }
    } catch (err) {
      console.error('Exception updating username:', err);
    }

    const localList = getLocalUsernames();
    const targetIndex = localList.findIndex(item => item.id === id);
    if (targetIndex !== -1) {
      localList[targetIndex] = { ...localList[targetIndex], ...updates };
      saveLocalUsernames(localList);
      return localList[targetIndex];
    }
    throw new Error('Username non trouvé');
  },

  async deleteUsername(id: string): Promise<void> {
    try {
      const { error } = await supabase.from('followup_usernames').delete().eq('id', id);
      if (error) {
        console.error('Supabase error deleting username:', error);
      }
    } catch (err) {
      console.error('Exception deleting username:', err);
    }

    const localList = getLocalUsernames().filter(item => item.id !== id);
    saveLocalUsernames(localList);
  },

  async getActiveUsernameList(): Promise<string[]> {
    const list = await this.getAllUsernames();
    return list.filter(item => item.is_active).map(item => item.username);
  },
};
