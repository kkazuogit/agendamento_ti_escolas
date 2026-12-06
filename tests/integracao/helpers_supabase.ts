import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/supabase';

export const URL_SUPABASE = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
export const CHAVE_ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

export const permitir_skip_integracao = process.env.PERMITIR_SKIP_INTEGRACAO === 'true';

export function criar_cliente_teste() {
  return createClient<Database>(URL_SUPABASE, CHAVE_ANON, {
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

export function garantir_supabase_disponivel(): void {
  if (!supabase_disponivel && !permitir_skip_integracao) {
    throw new Error(
      `Supabase local offline em ${URL_SUPABASE}. Inicie com "npx supabase start" ou defina PERMITIR_SKIP_INTEGRACAO=true.`,
    );
  }
}
