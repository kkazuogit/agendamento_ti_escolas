import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardCasca } from '../../src/components/DashboardCasca';
import { obter_hash_do_modulo, obter_modulo_do_hash } from '../../src/lib/roteamento_hash';

const mock_order = vi.fn();

vi.mock('../../src/lib/supabase', () => ({
  cliente_supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          is: () => ({
            lt: () => ({
              gt: () => ({
                order: mock_order,
              }),
            }),
          }),
        }),
      }),
    }),
  },
}));

const perfil_admin = {
  id: '1',
  nome: 'Administrador TI',
  email: 'admin@escola.local',
  perfil: 'admin' as const,
};

describe('Roteamento por hash', () => {
  it('mapeia hashes para módulos respeitando permissão de admin', () => {
    expect(obter_modulo_do_hash('', true)).toBe('inicio');
    expect(obter_modulo_do_hash('#/', true)).toBe('inicio');
    expect(obter_modulo_do_hash('#/ativos', true)).toBe('ativos');
    expect(obter_modulo_do_hash('#/ativos', false)).toBe('inicio');
    expect(obter_modulo_do_hash('#/agendamentos', false)).toBe('agendamentos');
    expect(obter_modulo_do_hash('#/relatorios', false)).toBe('relatorios');
    expect(obter_hash_do_modulo('agendamentos')).toBe('#/agendamentos');
  });
});

describe('DashboardCasca — erro de resumo e navegação por hash', () => {
  beforeEach(() => {
    window.location.hash = '';
    mock_order.mockReset();
  });

  it('exibe alerta de erro com opção de tentar novamente quando falha o resumo de hoje', async () => {
    const usuario = userEvent.setup();
    mock_order
      .mockResolvedValueOnce({ data: null, error: { message: 'Falha de rede' } })
      .mockResolvedValueOnce({ data: [], error: null });

    render(<DashboardCasca perfil={perfil_admin} ao_sair={vi.fn()} />);

    const alerta = await screen.findByTestId('erro_resumo_hoje');
    expect(alerta).toHaveAttribute('role', 'alert');
    expect(screen.queryByTestId('resumo_agendamentos_vazio')).not.toBeInTheDocument();

    const btn_tentar = screen.getByTestId('btn_tentar_novamente_resumo');
    await usuario.click(btn_tentar);

    expect(await screen.findByTestId('resumo_agendamentos_vazio')).toBeInTheDocument();
    expect(screen.queryByTestId('erro_resumo_hoje')).not.toBeInTheDocument();
  });

  it('sincroniza o módulo ativo com window.location.hash e evento hashchange', async () => {
    mock_order.mockResolvedValue({ data: [], error: null });
    window.location.hash = '#/relatorios';

    render(<DashboardCasca perfil={perfil_admin} ao_sair={vi.fn()} />);

    await waitFor(() => {
      expect(screen.queryByTestId('resumo_agendamentos_hoje')).not.toBeInTheDocument();
    });

    act(() => {
      window.location.hash = '#/';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(await screen.findByTestId('resumo_agendamentos_hoje')).toBeInTheDocument();
  });
});
