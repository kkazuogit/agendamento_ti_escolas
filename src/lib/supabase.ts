import { createClient } from '@supabase/supabase-js';

const url_supabase =
  import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const chave_anon_supabase =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'chave_anon_placeholder_para_build';

export const cliente_supabase = createClient(url_supabase, chave_anon_supabase);
