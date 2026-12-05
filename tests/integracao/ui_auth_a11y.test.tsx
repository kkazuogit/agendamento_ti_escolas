import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { DashboardCasca } from '../../src/components/DashboardCasca';

describe('Integração UI — Auth, Dashboard e Barra A11y', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('alterna controles da barra de acessibilidade e valida formulário de login', async () => {
    const usuario = userEvent.setup();
    render(<App />);

    const btn_aumentar = screen.getByTestId('btn_fonte_aumentar');
    await usuario.click(btn_aumentar);
    expect(document.documentElement.getAttribute('data-tamanho-fonte')).toBe('grande');

    const btn_tema = screen.getByTestId('btn_alternar_tema');
    await usuario.click(btn_tema);
    expect(document.documentElement.getAttribute('data-tema')).toBe('escuro');

    const btn_contraste = screen.getByTestId('btn_alternar_contraste');
    await usuario.click(btn_contraste);
    expect(document.documentElement.getAttribute('data-alto-contraste')).toBe('true');

    const btn_entrar = await screen.findByTestId('btn_entrar');
    await usuario.click(btn_entrar);
    expect(await screen.findByText('Informe o e-mail.')).toBeInTheDocument();
  });

  it('controla visibilidade do módulo de Ativos por perfil no Dashboard', () => {
    const ao_sair = vi.fn();

    const { unmount } = render(
      <DashboardCasca
        perfil={{
          id: '1',
          nome: 'Administrador TI',
          email: 'admin@escola.local',
          perfil: 'admin',
        }}
        ao_sair={ao_sair}
      />,
    );
    expect(screen.getByTestId('card_modulo_ativos')).toBeInTheDocument();
    expect(screen.getByTestId('card_modulo_agendamentos')).toBeInTheDocument();
    expect(screen.getByTestId('card_modulo_relatorios')).toBeInTheDocument();
    unmount();

    render(
      <DashboardCasca
        perfil={{
          id: '2',
          nome: 'Professor João',
          email: 'professor@escola.local',
          perfil: 'usuario',
        }}
        ao_sair={ao_sair}
      />,
    );
    expect(screen.queryByTestId('card_modulo_ativos')).not.toBeInTheDocument();
    expect(screen.getByTestId('card_modulo_agendamentos')).toBeInTheDocument();
    expect(screen.getByTestId('card_modulo_relatorios')).toBeInTheDocument();
  });
});
