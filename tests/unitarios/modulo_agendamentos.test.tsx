import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModuloAgendamentos } from '../../src/components/ModuloAgendamentos';
import { FalhaServico } from '../../src/services/erro_servico';
import type { AgendamentoDetalhado, Ativo, DadosPerfil } from '../../src/types/dominio';

const mock_listar_ativos_disponiveis = vi.fn();
const mock_listar_agendamentos = vi.fn();
const mock_criar_agendamento_registro = vi.fn();
const mock_cancelar_agendamento = vi.fn();
const mock_reativar_agendamento = vi.fn();

vi.mock('../../src/services/agendamentos_servico', () => ({
  LIMITE_PAGINA_AGENDAMENTOS_PADRAO: 50,
  listar_ativos_disponiveis: (...args: unknown[]) => mock_listar_ativos_disponiveis(...args),
  listar_agendamentos: (...args: unknown[]) => mock_listar_agendamentos(...args),
  criar_agendamento_registro: (...args: unknown[]) => mock_criar_agendamento_registro(...args),
  cancelar_agendamento: (...args: unknown[]) => mock_cancelar_agendamento(...args),
  reativar_agendamento: (...args: unknown[]) => mock_reativar_agendamento(...args),
}));

const perfil_professor: DadosPerfil = {
  id: 'prof-1',
  nome: 'Professor Teste',
  email: 'professor@escola.local',
  perfil: 'professor',
};

const ativo_disponivel: Ativo = {
  id: 'at-1',
  nome: 'Projetor Epson',
  codigo_patrimonio: 'PAT-001',
  categoria: 'Audiovisual',
  status: 'disponivel',
  observacoes: '',
  excluido_em: null,
  criado_em: '2026-12-01T10:00:00Z',
  atualizado_em: '2026-12-01T10:00:00Z',
};

const agendamento_exemplo: AgendamentoDetalhado = {
  id: 'ag-1',
  ativo_id: 'at-1',
  usuario_id: 'prof-1',
  data_inicio: '2026-12-10T10:00:00Z',
  data_fim: '2026-12-10T11:00:00Z',
  local_uso: 'Sala 102',
  finalidade: 'Aula de programação',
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
    id: 'prof-1',
    nome: 'Professor Teste',
    email: 'professor@escola.local',
  },
};

describe('ModuloAgendamentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exibe estado de carregamento enquanto busca equipamentos e agendamentos', async () => {
    let resolver_agendamentos!: (valor: {
      itens: AgendamentoDetalhado[];
      total: number;
      pagina: number;
      limite: number;
    }) => void;

    mock_listar_ativos_disponiveis.mockResolvedValue([ativo_disponivel]);
    mock_listar_agendamentos.mockReturnValue(
      new Promise((resolve) => {
        resolver_agendamentos = resolve;
      }),
    );

    render(<ModuloAgendamentos perfil={perfil_professor} ao_voltar={vi.fn()} />);

    expect(screen.getByTestId('carregando_agendamentos')).toHaveTextContent(
      'Carregando agendamentos...',
    );

    resolver_agendamentos({ itens: [agendamento_exemplo], total: 1, pagina: 1, limite: 50 });

    expect(await screen.findByTestId('linha_agendamento_ag-1')).toBeInTheDocument();
  });

  it('exibe erro de conflito de versão ao tentar cancelar agendamento desatualizado', async () => {
    const usuario = userEvent.setup();
    mock_listar_ativos_disponiveis.mockResolvedValue([ativo_disponivel]);
    mock_listar_agendamentos.mockResolvedValue({
      itens: [agendamento_exemplo],
      total: 1,
      pagina: 1,
      limite: 50,
    });
    mock_cancelar_agendamento.mockRejectedValue(
      new FalhaServico({
        mensagem:
          'Este agendamento foi alterado por outro usuário. Recarregue a lista antes de cancelar.',
        conflito_versao: true,
      }),
    );

    render(<ModuloAgendamentos perfil={perfil_professor} ao_voltar={vi.fn()} />);

    await screen.findByTestId('linha_agendamento_ag-1');
    await usuario.click(screen.getByTestId('btn_cancelar_agendamento_ag-1'));
    expect(screen.getByTestId('modal_confirmacao_cancelamento')).toBeInTheDocument();

    await usuario.click(screen.getByTestId('btn_confirmar_cancelamento'));

    const alerta = await screen.findByTestId('alerta_erro_agendamento');
    expect(alerta).toHaveAttribute('role', 'alert');
    expect(alerta).toHaveTextContent(
      'Este agendamento foi alterado por outro usuário. Recarregue a lista antes de cancelar.',
    );
  });

  it('executa fluxo de cancelamento com confirmação e reativação via toast Desfazer', async () => {
    const usuario = userEvent.setup();
    mock_listar_ativos_disponiveis.mockResolvedValue([ativo_disponivel]);
    mock_listar_agendamentos
      .mockResolvedValueOnce({ itens: [agendamento_exemplo], total: 1, pagina: 1, limite: 50 })
      .mockResolvedValueOnce({ itens: [], total: 0, pagina: 1, limite: 50 })
      .mockResolvedValueOnce({ itens: [agendamento_exemplo], total: 1, pagina: 1, limite: 50 });
    mock_cancelar_agendamento.mockResolvedValue(undefined);
    mock_reativar_agendamento.mockResolvedValue(undefined);

    render(<ModuloAgendamentos perfil={perfil_professor} ao_voltar={vi.fn()} />);

    await screen.findByTestId('linha_agendamento_ag-1');
    await usuario.click(screen.getByTestId('btn_cancelar_agendamento_ag-1'));
    await usuario.click(screen.getByTestId('btn_confirmar_cancelamento'));

    await waitFor(() => {
      expect(mock_cancelar_agendamento).toHaveBeenCalledWith('ag-1', '2026-12-01T10:00:00Z');
    });

    expect(await screen.findByTestId('toast_desfazer_cancelamento')).toBeInTheDocument();
    await usuario.click(screen.getByTestId('btn_desfazer_cancelamento'));

    await waitFor(() => {
      expect(mock_reativar_agendamento).toHaveBeenCalledWith('ag-1');
    });
    expect(await screen.findByTestId('alerta_sucesso_agendamento')).toHaveTextContent(
      'Cancelamento desfeito com sucesso.',
    );
  });
});
