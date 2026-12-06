import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  criar_cliente_teste,
  garantir_supabase_disponivel,
  permitir_skip_integracao,
  supabase_disponivel,
} from './helpers_supabase';

const ATIVO_DISPONIVEL_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';

describe.skipIf(!supabase_disponivel && permitir_skip_integracao)(
  'Integração Agendamentos — Conflito no Banco, Manutenção e RLS (Supabase Local)',
  () => {
    let ids_agendamentos_criados: string[] = [];
    let ids_ativos_criados: string[] = [];
    let ano_isolado = 2030;

    beforeAll(() => {
      garantir_supabase_disponivel();
    });

    beforeEach(() => {
      ids_agendamentos_criados = [];
      ids_ativos_criados = [];
      ano_isolado = 2030 + (Math.floor(Date.now() / 1000) % 50);
    });

    afterEach(async () => {
      if (!supabase_disponivel) return;
      const cliente_admin = criar_cliente_teste();
      const { error: erro_login } = await cliente_admin.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });
      if (erro_login) return;

      if (ids_agendamentos_criados.length > 0) {
        await cliente_admin.from('agendamentos').delete().in('id', ids_agendamentos_criados);
      }
      if (ids_ativos_criados.length > 0) {
        await cliente_admin.from('ativos').delete().in('id', ids_ativos_criados);
      }
    });

    it('cria agendamento válido, bloqueia double booking, permite horário encostado e libera após cancelamento', async () => {
      const cliente_admin = criar_cliente_teste();
      const { data: auth_admin, error: erro_login } = await cliente_admin.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });
      expect(erro_login).toBeNull();
      const admin_id = auth_admin.user!.id;

      const inicio_1 = `${ano_isolado}-05-10T08:00:00.000Z`;
      const fim_1 = `${ano_isolado}-05-10T09:00:00.000Z`;

      await cliente_admin
        .from('agendamentos')
        .delete()
        .eq('ativo_id', ATIVO_DISPONIVEL_ID)
        .gte('data_inicio', `${ano_isolado}-05-10T00:00:00.000Z`)
        .lte('data_fim', `${ano_isolado}-05-10T23:59:59.000Z`);

      const { data: ag1, error: erro_ag1 } = await cliente_admin
        .from('agendamentos')
        .insert({
          ativo_id: ATIVO_DISPONIVEL_ID,
          usuario_id: admin_id,
          data_inicio: inicio_1,
          data_fim: fim_1,
          local_uso: 'Sala 101',
          finalidade: 'Teste integração válido',
          status: 'ativo',
        })
        .select()
        .single();

      expect(erro_ag1).toBeNull();
      expect(ag1?.id).toBeTruthy();
      if (ag1?.id) ids_agendamentos_criados.push(ag1.id);

      const { error: erro_conflito } = await cliente_admin.from('agendamentos').insert({
        ativo_id: ATIVO_DISPONIVEL_ID,
        usuario_id: admin_id,
        data_inicio: `${ano_isolado}-05-10T08:30:00.000Z`,
        data_fim: `${ano_isolado}-05-10T09:30:00.000Z`,
        local_uso: 'Sala 102',
        finalidade: 'Tentativa de double booking',
        status: 'ativo',
      });

      expect(erro_conflito).not.toBeNull();
      expect(erro_conflito?.message.toLowerCase()).toContain('conflito');

      const { data: ag_encostado, error: erro_encostado } = await cliente_admin
        .from('agendamentos')
        .insert({
          ativo_id: ATIVO_DISPONIVEL_ID,
          usuario_id: admin_id,
          data_inicio: `${ano_isolado}-05-10T09:00:00.000Z`,
          data_fim: `${ano_isolado}-05-10T10:00:00.000Z`,
          local_uso: 'Sala 103',
          finalidade: 'Horário encostado permitido',
          status: 'ativo',
        })
        .select()
        .single();

      expect(erro_encostado).toBeNull();
      expect(ag_encostado?.id).toBeTruthy();
      if (ag_encostado?.id) ids_agendamentos_criados.push(ag_encostado.id);

      const { error: erro_cancelar } = await cliente_admin
        .from('agendamentos')
        .update({ status: 'cancelado', cancelado_em: new Date().toISOString() })
        .eq('id', ag1!.id);
      expect(erro_cancelar).toBeNull();

      const { data: ag_liberado, error: erro_liberado } = await cliente_admin
        .from('agendamentos')
        .insert({
          ativo_id: ATIVO_DISPONIVEL_ID,
          usuario_id: admin_id,
          data_inicio: inicio_1,
          data_fim: fim_1,
          local_uso: 'Sala 104',
          finalidade: 'Horário liberado após cancelamento',
          status: 'ativo',
        })
        .select()
        .single();

      expect(erro_liberado).toBeNull();
      expect(ag_liberado?.id).toBeTruthy();
      if (ag_liberado?.id) ids_agendamentos_criados.push(ag_liberado.id);
    });

    it('bloqueia agendamento para ativo em manutenção e impede professor de cancelar agendamento de outro usuário (RLS)', async () => {
      const cliente_admin = criar_cliente_teste();
      const { data: auth_admin } = await cliente_admin.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });
      const admin_id = auth_admin.user!.id;

      const { data: ativo_manutencao, error: erro_ativo } = await cliente_admin
        .from('ativos')
        .insert({
          nome: 'Tablet Manutenção Teste',
          codigo_patrimonio: `PAT-MANUT-${Date.now()}`,
          categoria: 'Tablet',
          status: 'manutencao',
          observacoes: 'Teste de bloqueio',
        })
        .select()
        .single();

      expect(erro_ativo).toBeNull();
      if (ativo_manutencao?.id) ids_ativos_criados.push(ativo_manutencao.id);

      await cliente_admin
        .from('agendamentos')
        .delete()
        .eq('ativo_id', ATIVO_DISPONIVEL_ID)
        .eq('data_inicio', `${ano_isolado}-05-12T14:00:00.000Z`);

      const { error: erro_ag_manutencao } = await cliente_admin.from('agendamentos').insert({
        ativo_id: ativo_manutencao!.id,
        usuario_id: admin_id,
        data_inicio: `${ano_isolado}-05-11T08:00:00.000Z`,
        data_fim: `${ano_isolado}-05-11T09:00:00.000Z`,
        local_uso: 'Laboratório',
        finalidade: 'Deve falhar por manutenção',
        status: 'ativo',
      });

      expect(erro_ag_manutencao).not.toBeNull();
      expect(erro_ag_manutencao?.message.toLowerCase()).toContain('indisponível');

      const { data: ag_admin, error: erro_ag_admin } = await cliente_admin
        .from('agendamentos')
        .insert({
          ativo_id: ATIVO_DISPONIVEL_ID,
          usuario_id: admin_id,
          data_inicio: `${ano_isolado}-05-12T14:00:00.000Z`,
          data_fim: `${ano_isolado}-05-12T15:00:00.000Z`,
          local_uso: 'Auditório',
          finalidade: 'Reserva do administrador',
          status: 'ativo',
        })
        .select()
        .single();

      expect(erro_ag_admin).toBeNull();
      if (ag_admin?.id) ids_agendamentos_criados.push(ag_admin.id);

      const cliente_prof = criar_cliente_teste();
      const { error: erro_login_prof } = await cliente_prof.auth.signInWithPassword({
        email: 'professor@escola.local',
        password: 'Prof@123',
      });
      expect(erro_login_prof).toBeNull();

      const { data: atualizado_por_prof } = await cliente_prof
        .from('agendamentos')
        .update({ status: 'cancelado', cancelado_em: new Date().toISOString() })
        .eq('id', ag_admin!.id)
        .select();

      expect(atualizado_por_prof ?? []).toHaveLength(0);
    });
  },
);
