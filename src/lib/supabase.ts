import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';

const eh_ambiente_local = import.meta.env.DEV || import.meta.env.MODE === 'test';
const url_supabase =
  import.meta.env.VITE_SUPABASE_URL || (eh_ambiente_local ? 'http://127.0.0.1:54321' : '');
const chave_anon_supabase =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  (eh_ambiente_local ? 'chave_anon_placeholder_para_build' : '');

if (import.meta.env.PROD && import.meta.env.MODE !== 'test') {
  if (!url_supabase || !chave_anon_supabase) {
    throw new Error(
      'Variáveis de ambiente VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY são obrigatórias em produção.',
    );
  }
}

export const cliente_supabase = createClient<Database>(url_supabase, chave_anon_supabase);
