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

describe('Integração Ativos — CRUD Admin, Soft-Delete e RLS (Supabase Local)', () => {
  it('admin cria, edita, faz soft-delete e restaura um ativo; rejeita patrimônio duplicado', async () => {
    if (!(await supabase_online())) {
      return;
    }

    const cliente = createClient(URL_SUPABASE, CHAVE_ANON);
    const { error: erro_login } = await cliente.auth.signInWithPassword({
      email: 'admin@escola.local',
      password: 'Admin@123',
    });
    expect(erro_login).toBeNull();

    const codigo_teste = `PAT-TEST-${Date.now()}`;

    const { data: criado, error: erro_criacao } = await cliente
      .from('ativos')
      .insert({
        nome: 'Chromebook Teste',
        codigo_patrimonio: codigo_teste,
        categoria: 'Notebook',
        status: 'disponivel',
        observacoes: 'Teste integração',
      })
      .select()
      .single();

    expect(erro_criacao).toBeNull();
    expect(criado?.codigo_patrimonio).toBe(codigo_teste);

    const { error: erro_duplicado } = await cliente.from('ativos').insert({
      nome: 'Duplicado',
      codigo_patrimonio: 'PAT-TI-001',
      categoria: 'Notebook',
      status: 'disponivel',
    });
    expect(erro_duplicado?.code).toBe('23505');

    const { error: erro_edicao } = await cliente
      .from('ativos')
      .update({ status: 'manutencao', observacoes: 'Em revisão' })
      .eq('id', criado.id);
    expect(erro_edicao).toBeNull();

    const { error: erro_soft_delete } = await cliente
      .from('ativos')
      .update({ excluido_em: new Date().toISOString() })
      .eq('id', criado.id);
    expect(erro_soft_delete).toBeNull();

    const { data: ativos_visiveis } = await cliente
      .from('ativos')
      .select('id')
      .is('excluido_em', null)
      .eq('id', criado.id);
    expect(ativos_visiveis).toHaveLength(0);

    const { error: erro_restaurar } = await cliente
      .from('ativos')
      .update({ excluido_em: null })
      .eq('id', criado.id);
    expect(erro_restaurar).toBeNull();

    const { data: restaurado } = await cliente
      .from('ativos')
      .select('id, status')
      .is('excluido_em', null)
      .eq('id', criado.id)
      .single();
    expect(restaurado?.status).toBe('manutencao');

    await cliente.from('ativos').delete().eq('id', criado.id);
  });

  it('professor (usuario) é bloqueado pelo RLS ao tentar criar, editar ou excluir ativo', async () => {
    if (!(await supabase_online())) {
      return;
    }

    const cliente = createClient(URL_SUPABASE, CHAVE_ANON);
    const { error: erro_login } = await cliente.auth.signInWithPassword({
      email: 'professor@escola.local',
      password: 'Prof@123',
    });
    expect(erro_login).toBeNull();

    const { error: erro_insert } = await cliente.from('ativos').insert({
      nome: 'Ativo Bloqueado',
      codigo_patrimonio: 'PAT-BLK-001',
      categoria: 'Notebook',
      status: 'disponivel',
    });
    expect(erro_insert).not.toBeNull();

    const { data: atualizados } = await cliente
      .from('ativos')
      .update({ nome: 'Tentativa Edição' })
      .eq('codigo_patrimonio', 'PAT-TI-001')
      .select();
    expect(atualizados ?? []).toHaveLength(0);

    const { data: excluidos } = await cliente
      .from('ativos')
      .delete()
      .eq('codigo_patrimonio', 'PAT-TI-001')
      .select();
    expect(excluidos ?? []).toHaveLength(0);
  });
});
