import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModuloAtivos } from '../../src/components/ModuloAtivos';
import { FalhaServico } from '../../src/services/erro_servico';
import type { Ativo, DadosPerfil } from '../../src/types/dominio';

const mock_listar_ativos = vi.fn();
const mock_criar_ativo = vi.fn();
const mock_atualizar_ativo = vi.fn();
const mock_excluir_ativo_logico = vi.fn();
const mock_restaurar_ativo_logico = vi.fn();

vi.mock('../../src/services/ativos_servico', () => ({
  LIMITE_PAGINA_ATIVOS_PADRAO: 50,
  listar_ativos: (...args: unknown[]) => mock_listar_ativos(...args),
  criar_ativo: (...args: unknown[]) => mock_criar_ativo(...args),
  atualizar_ativo: (...args: unknown[]) => mock_atualizar_ativo(...args),
  excluir_ativo_logico: (...args: unknown[]) => mock_excluir_ativo_logico(...args),
  restaurar_ativo_logico: (...args: unknown[]) => mock_restaurar_ativo_logico(...args),
}));

const perfil_admin: DadosPerfil = {
  id: 'admin-1',
  nome: 'Administrador TI',
  email: 'admin@escola.local',
  perfil: 'admin',
};

const perfil_professor: DadosPerfil = {
  id: 'prof-1',
  nome: 'Professor Teste',
  email: 'professor@escola.local',
  perfil: 'professor',
};

const ativo_exemplo: Ativo = {
  id: 'at-1',
  nome: 'Notebook Lenovo',
  codigo_patrimonio: 'PAT-001',
  categoria: 'Informática',
  status: 'disponivel',
  observacoes: 'Com carregador',
  excluido_em: null,
  criado_em: '2026-12-01T10:00:00Z',
  atualizado_em: '2026-12-01T10:00:00Z',
};

describe('ModuloAtivos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('bloqueia acesso para usuário não administrador', async () => {
    mock_listar_ativos.mockResolvedValue({ itens: [], total: 0, pagina: 1, limite: 50 });
    render(<ModuloAtivos perfil={perfil_professor} ao_voltar={vi.fn()} />);

    expect(screen.getByTestId('modulo_ativos_restrito')).toBeInTheDocument();
    expect(screen.getByText('Acesso Restrito')).toBeInTheDocument();
    await waitFor(() => {
      expect(mock_listar_ativos).toHaveBeenCalledTimes(1);
    });
  });

  it('exibe estado de carregamento enquanto busca os ativos', async () => {
    let resolver_lista!: (valor: {
      itens: Ativo[];
      total: number;
      pagina: number;
      limite: number;
    }) => void;
    mock_listar_ativos.mockReturnValue(
      new Promise((resolve) => {
        resolver_lista = resolve;
      }),
    );

    render(<ModuloAtivos perfil={perfil_admin} ao_voltar={vi.fn()} />);

    expect(screen.getByText('Carregando ativos...')).toBeInTheDocument();

    resolver_lista({ itens: [ativo_exemplo], total: 1, pagina: 1, limite: 50 });

    expect(await screen.findByTestId('item_ativo_PAT-001')).toBeInTheDocument();
  });

  it('exibe erro de conflito de versão ao tentar salvar ativo desatualizado', async () => {
    const usuario = userEvent.setup();
    mock_listar_ativos.mockResolvedValue({
      itens: [ativo_exemplo],
      total: 1,
      pagina: 1,
      limite: 50,
    });
    mock_atualizar_ativo.mockRejectedValue(
      new FalhaServico({
        mensagem:
          'Este ativo foi alterado por outro usuário. Recarregue a lista antes de salvar novamente.',
        conflito_versao: true,
      }),
    );

    render(<ModuloAtivos perfil={perfil_admin} ao_voltar={vi.fn()} />);

    await screen.findByTestId('item_ativo_PAT-001');
    await usuario.click(screen.getByTestId('btn_editar_ativo_PAT-001'));

    const input_nome = screen.getByTestId('input_nome_ativo');
    await usuario.clear(input_nome);
    await usuario.type(input_nome, 'Notebook Lenovo Atualizado');
    await usuario.click(screen.getByTestId('btn_salvar_ativo'));

    const alerta = await screen.findByTestId('mensagem_erro_ativos');
    expect(alerta).toHaveAttribute('role', 'alert');
    expect(alerta).toHaveTextContent(
      'Este ativo foi alterado por outro usuário. Recarregue a lista antes de salvar novamente.',
    );
  });

  it('executa fluxo de exclusão lógica com confirmação e restauração via toast Desfazer', async () => {
    const usuario = userEvent.setup();
    mock_listar_ativos
      .mockResolvedValueOnce({ itens: [ativo_exemplo], total: 1, pagina: 1, limite: 50 })
      .mockResolvedValueOnce({ itens: [], total: 0, pagina: 1, limite: 50 })
      .mockResolvedValueOnce({ itens: [ativo_exemplo], total: 1, pagina: 1, limite: 50 });
    mock_excluir_ativo_logico.mockResolvedValue(undefined);
    mock_restaurar_ativo_logico.mockResolvedValue(undefined);

    render(<ModuloAtivos perfil={perfil_admin} ao_voltar={vi.fn()} />);

    await screen.findByTestId('item_ativo_PAT-001');
    await usuario.click(screen.getByTestId('btn_excluir_ativo_PAT-001'));

    expect(screen.getByTestId('modal_confirmacao_exclusao')).toBeInTheDocument();
    await usuario.click(screen.getByTestId('btn_confirmar_exclusao'));

    await waitFor(() => {
      expect(mock_excluir_ativo_logico).toHaveBeenCalledWith('at-1');
    });

    expect(await screen.findByTestId('toast_desfazer')).toBeInTheDocument();
    await usuario.click(screen.getByTestId('btn_desfazer_exclusao'));

    await waitFor(() => {
      expect(mock_restaurar_ativo_logico).toHaveBeenCalledWith('at-1');
    });
    expect(await screen.findByTestId('mensagem_sucesso_ativos')).toHaveTextContent(
      'Ativo "Notebook Lenovo" restaurado com sucesso.',
    );
  });
});
