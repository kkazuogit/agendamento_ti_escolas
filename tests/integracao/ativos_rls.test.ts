import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  criar_cliente_teste,
  garantir_supabase_disponivel,
  permitir_skip_integracao,
  supabase_disponivel,
} from './helpers_supabase';

describe.skipIf(!supabase_disponivel && permitir_skip_integracao)(
  'Integração Ativos — CRUD Admin, Soft-Delete e RLS (Supabase Local)',
  () => {
    let ids_ativos_criados: string[] = [];

    beforeAll(() => {
      garantir_supabase_disponivel();
    });

    beforeEach(() => {
      ids_ativos_criados = [];
    });

    afterEach(async () => {
      if (!supabase_disponivel || ids_ativos_criados.length === 0) return;
      const cliente = criar_cliente_teste();
      const { error } = await cliente.auth.signInWithPassword({
        email: 'admin@escola.local',
        password: 'Admin@123',
      });
      if (!error) {
        await cliente.from('ativos').delete().in('id', ids_ativos_criados);
      }
    });
    it('admin cria, edita, faz soft-delete e restaura um ativo; rejeita patrimônio duplicado', async () => {
      const cliente = criar_cliente_teste();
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
      if (criado?.id) ids_ativos_criados.push(criado.id);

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
    });

    it('professor (usuario) é bloqueado pelo RLS ao tentar criar, editar ou excluir ativo', async () => {
      const cliente = criar_cliente_teste();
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
  },
);
