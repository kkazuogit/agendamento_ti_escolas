import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { agregar_metricas_relatorio, gerar_csv_relatorio } from '../../src/lib/relatorios';
import type { AgendamentoDetalhado } from '../../src/types/dominio';
import {
  criar_cliente_teste,
  garantir_supabase_disponivel,
  permitir_skip_integracao,
  supabase_disponivel,
} from './helpers_supabase';

const ATIVO_NOTEBOOK_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
const ATIVO_PROJETOR_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';

describe.skipIf(!supabase_disponivel && permitir_skip_integracao)(
  'Integração Relatórios — Agregação Real no Supabase Local',
  () => {
    let ids_agendamentos_criados: string[] = [];
    let ano_isolado = 2040;

    beforeAll(() => {
      garantir_supabase_disponivel();
    });

    beforeEach(() => {
      ids_agendamentos_criados = [];
      ano_isolado = 2040 + (Math.floor(Date.now() / 1000) % 40);
    });

    afterEach(async () => {
      if (!supabase_disponivel || ids_agendamentos_criados.length === 0) return;
      const cliente_admin = criar_cliente_teste();
      const { error } = await cliente_admin.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });
      if (!error) {
        await cliente_admin.from('agendamentos').delete().in('id', ids_agendamentos_criados);
      }
    });
    it('agrega corretamente ativos do seed e agendamentos ativos/cancelados no período filtrado', async () => {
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
          data_inicio: `${ano_isolado}-06-15T08:00:00.000Z`,
          data_fim: `${ano_isolado}-06-15T09:00:00.000Z`,
          local_uso: 'Laboratório 1',
          finalidade: 'Teste relatório ativo 1',
          status: 'ativo',
        })
        .select('id')
        .single();
      expect(erro_ag1).toBeNull();
      if (ag1?.id) ids_agendamentos_criados.push(ag1.id);

      const { data: ag2, error: erro_ag2 } = await cliente_prof
        .from('agendamentos')
        .insert({
          ativo_id: ATIVO_NOTEBOOK_ID,
          usuario_id: prof_id,
          data_inicio: `${ano_isolado}-06-15T10:00:00.000Z`,
          data_fim: `${ano_isolado}-06-15T11:00:00.000Z`,
          local_uso: 'Sala 202',
          finalidade: 'Teste relatório cancelado',
          status: 'ativo',
        })
        .select('id')
        .single();
      expect(erro_ag2).toBeNull();
      if (ag2?.id) ids_agendamentos_criados.push(ag2.id);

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
          data_inicio: `${ano_isolado}-06-16T14:00:00.000Z`,
          data_fim: `${ano_isolado}-06-16T15:00:00.000Z`,
          local_uso: 'Auditório',
          finalidade: 'Teste relatório ativo 2',
          status: 'ativo',
        })
        .select('id')
        .single();
      expect(erro_ag3).toBeNull();
      if (ag3?.id) ids_agendamentos_criados.push(ag3.id);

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

      const resumo_diario = agregar_metricas_relatorio(lista, 'diario', `${ano_isolado}-06-15`);
      expect(resumo_diario.total_agendamentos).toBe(2);
      expect(resumo_diario.total_ativos).toBe(1);
      expect(resumo_diario.total_cancelados).toBe(1);
      expect(resumo_diario.taxa_cancelamento_percentual).toBe(50);

      const resumo_mensal = agregar_metricas_relatorio(lista, 'mensal', `${ano_isolado}-06-15`);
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
    });
  },
);
