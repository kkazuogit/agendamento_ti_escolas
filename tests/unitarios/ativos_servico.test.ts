import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LIMITE_PAGINA_ATIVOS_PADRAO,
  atualizar_ativo,
  criar_ativo,
  excluir_ativo_logico,
  listar_ativos,
  restaurar_ativo_logico,
} from '../../src/services/ativos_servico';
import { FalhaServico } from '../../src/services/erro_servico';

const mock_from = vi.fn();

vi.mock('../../src/lib/supabase', () => ({
  cliente_supabase: {
    from: (...args: unknown[]) => mock_from(...args),
  },
}));

describe('Serviço de Ativos (ativos_servico)', () => {
  beforeEach(() => {
    mock_from.mockReset();
  });

  describe('listar_ativos', () => {
    it('lista ativos com paginação padrão e normaliza observações nulas', async () => {
      const mock_range = vi.fn().mockResolvedValue({
        data: [
          {
            id: 'at-1',
            nome: 'Notebook Dell',
            codigo_patrimonio: 'PAT-001',
            categoria: 'Informática',
            status: 'disponivel',
            observacoes: null,
            excluido_em: null,
            criado_em: '2026-12-01T10:00:00Z',
            atualizado_em: '2026-12-01T10:00:00Z',
          },
        ],
        error: null,
        count: 1,
      });
      const mock_order = vi.fn().mockReturnValue({ range: mock_range });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_select = vi.fn().mockReturnValue({ is: mock_is });
      mock_from.mockReturnValue({ select: mock_select });

      const resultado = await listar_ativos();

      expect(mock_from).toHaveBeenCalledWith('ativos');
      expect(mock_range).toHaveBeenCalledWith(0, LIMITE_PAGINA_ATIVOS_PADRAO - 1);
      expect(resultado).toEqual({
        itens: [
          expect.objectContaining({
            id: 'at-1',
            observacoes: '',
            status: 'disponivel',
          }),
        ],
        total: 1,
        pagina: 1,
        limite: LIMITE_PAGINA_ATIVOS_PADRAO,
      });
    });

    it('aplica clamping em página e limite fora da faixa permitida', async () => {
      const mock_range = vi.fn().mockResolvedValue({ data: null, error: null, count: null });
      const mock_order = vi.fn().mockReturnValue({ range: mock_range });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_select = vi.fn().mockReturnValue({ is: mock_is });
      mock_from.mockReturnValue({ select: mock_select });

      const res_min = await listar_ativos(-3, 0);
      expect(res_min.pagina).toBe(1);
      expect(res_min.limite).toBe(1);
      expect(res_min.total).toBe(0);
      expect(mock_range).toHaveBeenCalledWith(0, 0);

      const res_max = await listar_ativos(2, 999);
      expect(res_max.pagina).toBe(2);
      expect(res_max.limite).toBe(200);
      expect(mock_range).toHaveBeenCalledWith(200, 399);
    });

    it('lança FalhaServico quando a consulta retorna erro', async () => {
      const mock_range = vi.fn().mockResolvedValue({
        data: null,
        error: { code: '500', message: 'Falha ao consultar ativos' },
        count: null,
      });
      const mock_order = vi.fn().mockReturnValue({ range: mock_range });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_select = vi.fn().mockReturnValue({ is: mock_is });
      mock_from.mockReturnValue({ select: mock_select });

      await expect(listar_ativos()).rejects.toThrow(FalhaServico);
    });
  });

  describe('criar_ativo', () => {
    const payload = {
      nome: 'Projetor Epson',
      codigo_patrimonio: 'PAT-002',
      categoria: 'Audiovisual',
      status: 'disponivel' as const,
      observacoes: 'Sala 101',
    };

    it('insere novo ativo com sucesso', async () => {
      const mock_insert = vi.fn().mockResolvedValue({ error: null });
      mock_from.mockReturnValue({ insert: mock_insert });

      await expect(criar_ativo(payload)).resolves.toBeUndefined();
      expect(mock_insert).toHaveBeenCalledWith(payload);
    });

    it('lança FalhaServico com duplicidade quando código é 23505', async () => {
      const mock_insert = vi.fn().mockResolvedValue({
        error: { code: '23505', message: 'duplicate key value' },
      });
      mock_from.mockReturnValue({ insert: mock_insert });

      await expect(criar_ativo(payload)).rejects.toMatchObject({
        duplicidade: true,
        codigo: '23505',
      });
    });

    it('lança FalhaServico para erro genérico na criação', async () => {
      const mock_insert = vi.fn().mockResolvedValue({
        error: { code: '42501', message: 'permission denied' },
      });
      mock_from.mockReturnValue({ insert: mock_insert });

      await expect(criar_ativo(payload)).rejects.toThrow(FalhaServico);
    });
  });

  describe('atualizar_ativo', () => {
    const payload = {
      nome: 'Projetor Atualizado',
      codigo_patrimonio: 'PAT-002',
      categoria: 'Audiovisual',
      status: 'manutencao' as const,
      observacoes: 'Troca de lâmpada',
    };

    it('atualiza ativo com sucesso verificando atualizado_em_esperado', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [{ id: 'at-1' }], error: null });
      const mock_eq_versao = vi.fn().mockReturnValue({ select: mock_select });
      const mock_eq_id = vi.fn().mockReturnValue({ eq: mock_eq_versao });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(
        atualizar_ativo('at-1', payload, '2026-12-01T10:00:00Z'),
      ).resolves.toBeUndefined();
      expect(mock_eq_id).toHaveBeenCalledWith('id', 'at-1');
      expect(mock_eq_versao).toHaveBeenCalledWith('atualizado_em', '2026-12-01T10:00:00Z');
    });

    it('atualiza ativo sem trava de versão quando atualizado_em_esperado não é informado', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [{ id: 'at-1' }], error: null });
      const mock_eq_id = vi.fn().mockReturnValue({ select: mock_select });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(atualizar_ativo('at-1', payload)).resolves.toBeUndefined();
    });

    it('lança FalhaServico com conflito_versao quando nenhum registro é atualizado', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [], error: null });
      const mock_eq_versao = vi.fn().mockReturnValue({ select: mock_select });
      const mock_eq_id = vi.fn().mockReturnValue({ eq: mock_eq_versao });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(atualizar_ativo('at-1', payload, '2026-12-01T10:00:00Z')).rejects.toMatchObject({
        conflito_versao: true,
      });
    });

    it('lança FalhaServico com duplicidade quando código é 23505', async () => {
      const mock_select = vi.fn().mockResolvedValue({
        data: null,
        error: { code: '23505', message: 'duplicate key value' },
      });
      const mock_eq_id = vi.fn().mockReturnValue({ select: mock_select });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(atualizar_ativo('at-1', payload)).rejects.toMatchObject({
        duplicidade: true,
        codigo: '23505',
      });
    });

    it('lança FalhaServico para erro genérico na atualização', async () => {
      const mock_select = vi.fn().mockResolvedValue({
        data: null,
        error: { code: '500', message: 'Erro interno' },
      });
      const mock_eq_id = vi.fn().mockReturnValue({ select: mock_select });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(atualizar_ativo('at-1', payload)).rejects.toThrow(FalhaServico);
    });
  });

  describe('excluir_ativo_logico e restaurar_ativo_logico', () => {
    it('realiza exclusão lógica e restauração com sucesso', async () => {
      const mock_eq = vi.fn().mockResolvedValue({ error: null });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(excluir_ativo_logico('at-1')).resolves.toBeUndefined();
      expect(mock_update).toHaveBeenCalledWith({
        excluido_em: expect.any(String),
      });
      expect(mock_eq).toHaveBeenCalledWith('id', 'at-1');

      await expect(restaurar_ativo_logico('at-1')).resolves.toBeUndefined();
      expect(mock_update).toHaveBeenCalledWith({ excluido_em: null });
    });

    it('lança FalhaServico quando exclusão ou restauração falham', async () => {
      const mock_eq = vi.fn().mockResolvedValue({
        error: { code: '42501', message: 'Sem permissão' },
      });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(excluir_ativo_logico('at-1')).rejects.toThrow(FalhaServico);
      await expect(restaurar_ativo_logico('at-1')).rejects.toThrow(FalhaServico);
    });
  });
});
