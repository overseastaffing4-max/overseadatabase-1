import { createClient } from '@supabase/supabase-js';

const supabaseAnon = createClient(
  'https://mnuknlvnxtmkzapxhder.supabase.co',
  'sb_publishable_HvSMSmG489AGR8ifysZ6eg_HunQOn9L'
);

async function run() {
  const { data: agents, error } = await supabaseAnon.from('agents').select('id, email, password');
  if (error) console.error("Error:", error);
  else console.log("Anon result:", agents);
}

run();
