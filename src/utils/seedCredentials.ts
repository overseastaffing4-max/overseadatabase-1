import { supabase } from '../lib/supabase';

export async function ensureDefaultCredentials() {
  try {
    // Check if any credentials exist in project_credentials
    const { data, error } = await supabase
      .from('project_credentials')
      .select('id')
      .limit(1);

    if (error) {
      console.warn('Could not check project_credentials in Supabase:', error);
      return;
    }

    if (data && data.length > 0) {
      // Table is already populated (with existing or modified PINs), do NOT recreate
      return;
    }

    // Only seed initial default if the credentials table is completely empty
    const { error: insertError } = await supabase
      .from('project_credentials')
      .insert([{
        name_user: 'MIKE THOMPSON',
        pin: '202608',
        role: 'Super Admin',
        created_at: new Date().toISOString()
      }]);

    if (insertError) {
      console.warn('Could not seed default credential:', insertError);
    } else {
      console.log('Successfully seeded initial default credential for MIKE THOMPSON in Supabase');
    }
  } catch (err) {
    console.warn('Could not auto-seed default credentials in Supabase:', err);
  }
}
