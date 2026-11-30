import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://mnuknlvnxtmkzapxhder.supabase.co';
const supabaseKey = 'sb_publishable_HvSMSmG489AGR8ifysZ6eg_HunQOn9L';
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data: dData, error: dErr } = await supabase.from('user_documents').select('*').limit(1);
  console.log('Documents:', dData && dData.length > 0 ? Object.keys(dData[0]) : dErr || 'Empty table');
}
test();
