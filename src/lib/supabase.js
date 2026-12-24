import { createClient } from '@supabase/supabase-js';

// Public project credentials. The publishable/anon key is safe to ship in the
// client — Row Level Security in Supabase controls what it can read or write.
const supabaseUrl = 'https://zlkwwcgloackpjojjwem.supabase.co';
const supabaseAnonKey = 'sb_publishable_qSyP2I4bWWtuWryLtvlJdw_F2tS7AoM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
