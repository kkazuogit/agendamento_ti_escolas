import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { agregar_metricas_relatorio, gerar_csv_relatorio } from '../../src/lib/relatorios';
import type { AgendamentoDetalhado } from '../../src/types/dominio';

const URL_SUPABASE = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const CHAVE_ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

const ATIVO_NOTEBOOK_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
const ATIVO_PROJETOR_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';

function criar_cliente_teste() {
  return createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function supabase_online(): Promise<boolean> {
  try {
    const resposta = await fetch(`${URL_SUPABASE}/auth/v1/health`);
    return resposta.ok;
  } catch {
    return false;
  }
}

describe('Integração Relatórios — Agregação Real no Supabase Local', () => {
  it('agrega corretamente ativos do seed e agendamentos ativos/cancelados no período filtrado', async () => {
    if (!(await supabase_online())) {
      return;
    }

    const cliente_admin = criar_cliente_teste();
    const { data: auth_admin, error: erro_admin } = await cliente_admin.auth.signInWithPassword({
      email: 'admin@escola.local',
      password: 'Admin@123',
    });
    expect(erro_admin).toBeNull();
    const admin_id = auth_admin.user!.id;

    const cliente_prof = criar_cliente_teste();
    const { data: auth_prof, error: erro_prof } = await cliente_prof.auth.signInWithPassword({
      email: 'professor@escola.local',
      password: 'Prof@123',
    });
    expect(erro_prof).toBeNull();
    const prof_id = auth_prof.user!.id;

    const { data: ag1, error: erro_ag1 } = await cliente_admin
      .from('agendamentos')
      .insert({
        ativo_id: ATIVO_NOTEBOOK_ID,
        usuario_id: admin_id,
        data_inicio: '2027-06-15T08:00:00.000Z',
        data_fim: '2027-06-15T09:00:00.000Z',
        local_uso: 'Laboratório 1',
        finalidade: 'Teste relatório ativo 1',
        status: 'ativo',
      })
      .select('id')
      .single();
    expect(erro_ag1).toBeNull();

    const { data: ag2, error: erro_ag2 } = await cliente_prof
      .from('agendamentos')
      .insert({
        ativo_id: ATIVO_NOTEBOOK_ID,
        usuario_id: prof_id,
        data_inicio: '2027-06-15T10:00:00.000Z',
        data_fim: '2027-06-15T11:00:00.000Z',
        local_uso: 'Sala 202',
        finalidade: 'Teste relatório cancelado',
        status: 'ativo',
      })
      .select('id')
      .single();
    expect(erro_ag2).toBeNull();

    const { error: erro_cancelar } = await cliente_prof
      .from('agendamentos')
      .update({ status: 'cancelado', cancelado_em: new Date().toISOString() })
      .eq('id', ag2!.id);
    expect(erro_cancelar).toBeNull();

    const { data: ag3, error: erro_ag3 } = await cliente_prof
      .from('agendamentos')
      .insert({
        ativo_id: ATIVO_PROJETOR_ID,
        usuario_id: prof_id,
        data_inicio: '2027-06-16T14:00:00.000Z',
        data_fim: '2027-06-16T15:00:00.000Z',
        local_uso: 'Auditório',
        finalidade: 'Teste relatório ativo 2',
        status: 'ativo',
      })
      .select('id')
      .single();
    expect(erro_ag3).toBeNull();

    try {
      const { data: registros, error: erro_consulta } = await cliente_admin
        .from('agendamentos')
        .select(
          `
          id, ativo_id, usuario_id, data_inicio, data_fim, local_uso, finalidade, status, cancelado_em, excluido_em, criado_em,
          ativo:ativos(id, nome, codigo_patrimonio, categoria, status),
          usuario:perfis(id, nome, email)
        `,
        )
        .in('id', [ag1!.id, ag2!.id, ag3!.id]);

      expect(erro_consulta).toBeNull();
      const lista = (registros as unknown as AgendamentoDetalhado[]) || [];

      const resumo_diario = agregar_metricas_relatorio(lista, 'diario', '2027-06-15');
      expect(resumo_diario.total_agendamentos).toBe(2);
      expect(resumo_diario.total_ativos).toBe(1);
      expect(resumo_diario.total_cancelados).toBe(1);
      expect(resumo_diario.taxa_cancelamento_percentual).toBe(50);

      const resumo_mensal = agregar_metricas_relatorio(lista, 'mensal', '2027-06-15');
      expect(resumo_mensal.total_agendamentos).toBe(3);
      expect(resumo_mensal.ranking_ativos[0].ativo_id).toBe(ATIVO_NOTEBOOK_ID);
      expect(resumo_mensal.ranking_ativos[0].nome).toBe('Notebook Dell Latitude 5430');
      expect(resumo_mensal.ranking_ativos[0].total_agendamentos).toBe(2);

      const usuario_prof = resumo_mensal.agendamentos_por_usuario.find(
        (u) => u.usuario_id === prof_id,
      );
      expect(usuario_prof?.nome).toBe('Professor João');
      expect(usuario_prof?.total_agendamentos).toBe(2);

      const csv = gerar_csv_relatorio(resumo_mensal.registros_filtrados);
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain('Notebook Dell Latitude 5430');
      expect(csv).toContain('Professor João');
    } finally {
      await cliente_admin
        .from('agendamentos')
        .delete()
        .in('id', [ag1!.id, ag2!.id, ag3!.id]);
    }
  });
});
