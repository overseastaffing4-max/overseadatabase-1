import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  'https://mnuknlvnxtmkzapxhder.supabase.co',
  'sb_secret_Ng_i8wVBu1v904Vtdyf40Q_y_VcMn7a',
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function run() {
  const { data: agents, error } = await supabaseAdmin.from('agents').select('id, email, password');
  if (error) throw error;
  
  console.log(`Found ${agents.length} agents`);
  console.log(agents.map(a => a.email + " - " + a.password).join("\n"));
}

run();
