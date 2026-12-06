import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LIMITE_PAGINA_AGENDAMENTOS_PADRAO,
  cancelar_agendamento,
  criar_agendamento_registro,
  listar_agendamentos,
  listar_ativos_disponiveis,
  reativar_agendamento,
} from '../../src/services/agendamentos_servico';
import { FalhaServico } from '../../src/services/erro_servico';

const mock_from = vi.fn();

vi.mock('../../src/lib/supabase', () => ({
  cliente_supabase: {
    from: (...args: unknown[]) => mock_from(...args),
  },
}));

describe('Serviço de Agendamentos (agendamentos_servico)', () => {
  beforeEach(() => {
    mock_from.mockReset();
  });

  describe('listar_ativos_disponiveis', () => {
    it('retorna ativos disponíveis normalizando observações e aplicando limite seguro', async () => {
      const mock_limit = vi.fn().mockResolvedValue({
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
      });
      const mock_order = vi.fn().mockReturnValue({ limit: mock_limit });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_eq = vi.fn().mockReturnValue({ is: mock_is });
      const mock_select = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ select: mock_select });

      const resultado = await listar_ativos_disponiveis(500);

      expect(mock_from).toHaveBeenCalledWith('ativos');
      expect(mock_limit).toHaveBeenCalledWith(200);
      expect(resultado).toHaveLength(1);
      expect(resultado[0]?.observacoes).toBe('');
    });

    it('retorna lista vazia quando data é nulo e lança FalhaServico em erro', async () => {
      const mock_limit = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({
          data: null,
          error: { code: '500', message: 'Erro de leitura' },
        });
      const mock_order = vi.fn().mockReturnValue({ limit: mock_limit });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_eq = vi.fn().mockReturnValue({ is: mock_is });
      const mock_select = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ select: mock_select });

      await expect(listar_ativos_disponiveis(0)).resolves.toEqual([]);
      expect(mock_limit).toHaveBeenCalledWith(1);

      await expect(listar_ativos_disponiveis()).rejects.toThrow(FalhaServico);
    });
  });

  describe('listar_agendamentos', () => {
    it('lista agendamentos paginados com dados de ativo e usuário', async () => {
      const mock_range = vi.fn().mockResolvedValue({
        data: [
          {
            id: 'ag-1',
            ativo_id: 'at-1',
            usuario_id: 'us-1',
            data_inicio: '2026-12-10T10:00:00Z',
            data_fim: '2026-12-10T11:00:00Z',
            local_uso: 'Sala 101',
            finalidade: 'Aula prática',
            status: 'ativo',
            cancelado_em: null,
            excluido_em: null,
            criado_em: '2026-12-01T10:00:00Z',
            atualizado_em: '2026-12-01T10:00:00Z',
            ativo: {
              id: 'at-1',
              nome: 'Projetor Epson',
              codigo_patrimonio: 'PAT-001',
              categoria: 'Audiovisual',
              status: 'disponivel',
            },
            usuario: {
              id: 'us-1',
              nome: 'Professor Teste',
              email: 'professor@escola.local',
            },
          },
          {
            id: 'ag-2',
            ativo_id: 'at-2',
            usuario_id: 'us-2',
            data_inicio: '2026-12-10T12:00:00Z',
            data_fim: '2026-12-10T13:00:00Z',
            local_uso: 'Auditório',
            finalidade: 'Reunião',
            status: 'cancelado',
            cancelado_em: '2026-12-02T10:00:00Z',
            excluido_em: null,
            criado_em: '2026-12-01T10:00:00Z',
            atualizado_em: '2026-12-02T10:00:00Z',
            ativo: null,
            usuario: null,
          },
        ],
        error: null,
        count: 2,
      });
      const mock_order = vi.fn().mockReturnValue({ range: mock_range });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_select = vi.fn().mockReturnValue({ is: mock_is });
      mock_from.mockReturnValue({ select: mock_select });

      const resultado = await listar_agendamentos();

      expect(mock_from).toHaveBeenCalledWith('agendamentos');
      expect(mock_range).toHaveBeenCalledWith(0, LIMITE_PAGINA_AGENDAMENTOS_PADRAO - 1);
      expect(resultado.total).toBe(2);
      expect(resultado.itens[0]?.ativo?.nome).toBe('Projetor Epson');
      expect(resultado.itens[1]?.ativo).toBeNull();
      expect(resultado.itens[1]?.usuario).toBeNull();
    });

    it('aplica clamping em página/limite e trata data nulo ou erro', async () => {
      const mock_range = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: null, count: null })
        .mockResolvedValueOnce({
          data: null,
          error: { code: '500', message: 'Falha de conexão' },
          count: null,
        });
      const mock_order = vi.fn().mockReturnValue({ range: mock_range });
      const mock_is = vi.fn().mockReturnValue({ order: mock_order });
      const mock_select = vi.fn().mockReturnValue({ is: mock_is });
      mock_from.mockReturnValue({ select: mock_select });

      const res = await listar_agendamentos(0, 999);
      expect(res.pagina).toBe(1);
      expect(res.limite).toBe(200);
      expect(res.total).toBe(0);
      expect(mock_range).toHaveBeenCalledWith(0, 199);

      await expect(listar_agendamentos()).rejects.toThrow(FalhaServico);
    });
  });

  describe('criar_agendamento_registro', () => {
    const dados = {
      ativo_id: 'at-1',
      usuario_id: 'us-1',
      data_inicio: '2026-12-10T10:00:00Z',
      data_fim: '2026-12-10T11:00:00Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    };

    it('cria agendamento com status ativo', async () => {
      const mock_insert = vi.fn().mockResolvedValue({ error: null });
      mock_from.mockReturnValue({ insert: mock_insert });

      await expect(criar_agendamento_registro(dados)).resolves.toBeUndefined();
      expect(mock_insert).toHaveBeenCalledWith({
        ...dados,
        status: 'ativo',
      });
    });

    it('traduz erro de conflito de horário via FalhaServico', async () => {
      const mock_insert = vi.fn().mockResolvedValue({
        error: { code: 'P0001', message: 'Conflito de horário para este ativo' },
      });
      mock_from.mockReturnValue({ insert: mock_insert });

      await expect(criar_agendamento_registro(dados)).rejects.toMatchObject({
        mensagem:
          'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
      });
    });
  });

  describe('cancelar_agendamento', () => {
    it('cancela agendamento com verificação de versão otimista', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [{ id: 'ag-1' }], error: null });
      const mock_eq_versao = vi.fn().mockReturnValue({ select: mock_select });
      const mock_eq_id = vi.fn().mockReturnValue({ eq: mock_eq_versao });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(cancelar_agendamento('ag-1', '2026-12-01T10:00:00Z')).resolves.toBeUndefined();
      expect(mock_update).toHaveBeenCalledWith({
        status: 'cancelado',
        cancelado_em: expect.any(String),
      });
      expect(mock_eq_versao).toHaveBeenCalledWith('atualizado_em', '2026-12-01T10:00:00Z');
    });

    it('cancela agendamento sem trava de versão quando atualizado_em_esperado é omitido', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [{ id: 'ag-1' }], error: null });
      const mock_eq_id = vi.fn().mockReturnValue({ select: mock_select });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(cancelar_agendamento('ag-1')).resolves.toBeUndefined();
    });

    it('lança FalhaServico com conflito_versao quando nenhum registro é atualizado', async () => {
      const mock_select = vi.fn().mockResolvedValue({ data: [], error: null });
      const mock_eq_versao = vi.fn().mockReturnValue({ select: mock_select });
      const mock_eq_id = vi.fn().mockReturnValue({ eq: mock_eq_versao });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(cancelar_agendamento('ag-1', '2026-12-01T10:00:00Z')).rejects.toMatchObject({
        conflito_versao: true,
      });
    });

    it('lança FalhaServico traduzida quando o cancelamento retorna erro do banco', async () => {
      const mock_select = vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'permission denied' },
      });
      const mock_eq_id = vi.fn().mockReturnValue({ select: mock_select });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq_id });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(cancelar_agendamento('ag-1')).rejects.toMatchObject({
        mensagem: 'Você não tem permissão para alterar este agendamento.',
      });
    });
  });

  describe('reativar_agendamento', () => {
    it('reativa agendamento cancelado com sucesso', async () => {
      const mock_eq = vi.fn().mockResolvedValue({ error: null });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(reativar_agendamento('ag-1')).resolves.toBeUndefined();
      expect(mock_update).toHaveBeenCalledWith({
        status: 'ativo',
        cancelado_em: null,
      });
      expect(mock_eq).toHaveBeenCalledWith('id', 'ag-1');
    });

    it('lança FalhaServico quando a reativação falha', async () => {
      const mock_eq = vi.fn().mockResolvedValue({
        error: { code: 'P0001', message: 'Conflito de horário ao reativar' },
      });
      const mock_update = vi.fn().mockReturnValue({ eq: mock_eq });
      mock_from.mockReturnValue({ update: mock_update });

      await expect(reativar_agendamento('ag-1')).rejects.toMatchObject({
        mensagem:
          'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
      });
    });
  });
});
