import { createClient } from '@supabase/supabase-js';

export const URL_SUPABASE = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
export const CHAVE_ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

export function criar_cliente_teste() {
  return createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function verificar_supabase_online(): Promise<boolean> {
  try {
    const resposta = await fetch(`${URL_SUPABASE}/auth/v1/health`);
    return resposta.ok;
  } catch {
    return false;
  }
}

export const supabase_disponivel = await verificar_supabase_online();
