import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

const URL_SUPABASE = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const CHAVE_ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

async function supabase_online(): Promise<boolean> {
  try {
    const resposta = await fetch(`${URL_SUPABASE}/auth/v1/health`);
    return resposta.ok;
  } catch {
    return false;
  }
}

describe('Integração Auth e RLS (Supabase Local)', () => {
  it('autentica admin@escola.local e lê todos os perfis via RLS', async () => {
    if (!(await supabase_online())) {
      return;
    }

    const cliente = createClient(URL_SUPABASE, CHAVE_ANON);
    const { data: auth_data, error: erro_login } =
      await cliente.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });

    expect(erro_login).toBeNull();
    expect(auth_data.user?.email).toBe('admin@escola.local');

    const { data: perfis, error: erro_perfis } = await cliente
      .from('perfis')
      .select('email, perfil');

    expect(erro_perfis).toBeNull();
    expect(perfis?.length).toBeGreaterThanOrEqual(2);
    expect(perfis?.find((p) => p.email === 'admin@escola.local')?.perfil).toBe(
      'admin',
    );
  });

  it('autentica professor@escola.local, lê apenas próprio perfil e 3 ativos iniciais', async () => {
    if (!(await supabase_online())) {
      return;
    }

    const cliente = createClient(URL_SUPABASE, CHAVE_ANON);
    const { data: auth_data, error: erro_login } =
      await cliente.auth.signInWithPassword({
        email: 'professor@escola.local',
        password: 'Prof@123',
      });

    expect(erro_login).toBeNull();
    expect(auth_data.user?.email).toBe('professor@escola.local');

    const { data: perfis, error: erro_perfis } = await cliente
      .from('perfis')
      .select('email, perfil');

    expect(erro_perfis).toBeNull();
    expect(perfis).toHaveLength(1);
    expect(perfis?.[0].perfil).toBe('usuario');

    const { data: ativos, error: erro_ativos } = await cliente
      .from('ativos')
      .select('codigo_patrimonio');

    expect(erro_ativos).toBeNull();
    const codigos = (ativos ?? []).map((a) => a.codigo_patrimonio);
    expect(codigos).toContain('PAT-TI-001');
    expect(codigos).toContain('PAT-TI-002');
    expect(codigos).toContain('PAT-TI-003');

    const { error: erro_insert } = await cliente.from('ativos').insert({
      nome: 'Teste Não Autorizado',
      codigo_patrimonio: 'PAT-INV-999',
      categoria: 'Outro',
    });
    expect(erro_insert).not.toBeNull();
  });
});
