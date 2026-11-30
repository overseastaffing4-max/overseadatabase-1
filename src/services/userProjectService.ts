import { supabase } from '../lib/supabase';
import { UserProject } from '../types/userInformation';

export const userProjectService = {
  async getProjectsByUserId(userId: string): Promise<UserProject[]> {
    const { data, error } = await supabase
      .from('user_projects')
      .select('*')
      .eq('user_information_id', userId)
      .order('start_date', { ascending: false });
    
    if (error) throw error;
    return data || [];
  },

  async createProject(project: Partial<UserProject>): Promise<UserProject> {
    const { data, error } = await supabase
      .from('user_projects')
      .insert([project])
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateProject(id: string, updates: Partial<UserProject>): Promise<UserProject> {
    const { data, error } = await supabase
      .from('user_projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async deleteProject(id: string): Promise<void> {
    const { error } = await supabase
      .from('user_projects')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
  }
};
