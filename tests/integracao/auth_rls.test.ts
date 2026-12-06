import { beforeAll, describe, expect, it } from 'vitest';
import {
  criar_cliente_teste,
  garantir_supabase_disponivel,
  permitir_skip_integracao,
  supabase_disponivel,
} from './helpers_supabase';

describe.skipIf(!supabase_disponivel && permitir_skip_integracao)(
  'Integração Auth e RLS (Supabase Local)',
  () => {
    beforeAll(() => {
      garantir_supabase_disponivel();
    });
    it('autentica admin@escola.local e lê todos os perfis via RLS', async () => {
      const cliente = criar_cliente_teste();
      const { data: auth_data, error: erro_login } = await cliente.auth.signInWithPassword({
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
      expect(perfis?.find((p) => p.email === 'admin@escola.local')?.perfil).toBe('admin');
    });

    it('autentica professor@escola.local, lê apenas próprio perfil e 3 ativos iniciais', async () => {
      const cliente = criar_cliente_teste();
      const { data: auth_data, error: erro_login } = await cliente.auth.signInWithPassword({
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
  },
);
