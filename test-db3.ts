import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://mnuknlvnxtmkzapxhder.supabase.co';
const supabaseKey = 'sb_publishable_HvSMSmG489AGR8ifysZ6eg_HunQOn9L';
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  // trick to get column names for empty table in supabase js without extra permission:
  // Usually we can't easily query information_schema from anon key. 
  // Wait, if I do an insert with an invalid payload or just view the file `src/services/userDocumentService.ts` I can see what I used.
}
test();
