// src/services/followupInactivityService.ts
import { supabase } from './supabase';

export const followupInactivityService = {
  async getMinutes(userEmail: string): Promise<number> {
    if (!userEmail) return 5;
    try {
      const { data, error } = await supabase
        .from('followup_user_inactivity')
        .select('inactivity_minutes')
        .eq('user_email', userEmail.trim().toLowerCase())
        .maybeSingle();
      if (error) throw error;
      return data?.inactivity_minutes ?? 5;
    } catch (err) {
      console.warn('Erreur getMinutes:', err);
      return 5;
    }
  },

  async setMinutes(userEmail: string, minutes: number): Promise<boolean> {
    if (!userEmail) return false;
    try {
      const { error } = await supabase
        .from('followup_user_inactivity')
        .upsert({
          user_email: userEmail.trim().toLowerCase(),
          inactivity_minutes: minutes,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_email' });
      if (error) throw error;
      return true;
    } catch (err) {
      console.warn('Erreur setMinutes:', err);
      return false;
    }
  },
};
