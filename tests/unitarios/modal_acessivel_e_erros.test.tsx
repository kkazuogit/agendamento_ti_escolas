import { useRef, useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { useModalAcessivel } from '../../src/lib/modal_acessivel';
import { FalhaServico, tratar_erro_supabase } from '../../src/services/erro_servico';

function ModalTeste() {
  const [aberto, set_aberto] = useState(false);
  const modal_ref = useRef<HTMLDivElement | null>(null);

  useModalAcessivel({
    aberto,
    ao_fechar: () => set_aberto(false),
    container_ref: modal_ref,
  });

  return (
    <div>
      <button type="button" data-testid="btn_abrir" onClick={() => set_aberto(true)}>
        Abrir
      </button>
      {aberto && (
        <div role="dialog" aria-modal="true" ref={modal_ref} tabIndex={-1}>
          <button type="button" data-testid="btn_primeiro">
            Primeiro
          </button>
          <button type="button" data-testid="btn_ultimo" onClick={() => set_aberto(false)}>
            Fechar
          </button>
        </div>
      )}
    </div>
  );
}

function ComponenteComErro(): never {
  throw new Error('Falha simulada');
}

describe('Modal Acessível, ErrorBoundary e ErroServico', () => {
  it('gerencia focus trap e fechamento por Escape no modal', async () => {
    const usuario = userEvent.setup();
    render(<ModalTeste />);

    await usuario.click(screen.getByTestId('btn_abrir'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('btn_primeiro')).toHaveFocus());

    const ultimo = screen.getByTestId('btn_ultimo');
    ultimo.focus();
    await usuario.tab();
    expect(screen.getByTestId('btn_primeiro')).toHaveFocus();

    await usuario.tab({ shift: true });
    expect(ultimo).toHaveFocus();

    await usuario.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('aciona gancho de telemetria no ErrorBoundary ao capturar erro', () => {
    const spy_console = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const gancho = vi.fn();

    render(
      <ErrorBoundary ao_registrar_erro={gancho}>
        <ComponenteComErro />
      </ErrorBoundary>,
    );

    expect(screen.getByTestId('erro_inesperado_container')).toBeInTheDocument();
    expect(gancho).toHaveBeenCalledTimes(1);
    expect(gancho.mock.calls[0][0].mensagem).toBe('Falha simulada');
    spy_console.mockRestore();
  });

  it('padroniza erros do Supabase em FalhaServico', () => {
    const dup = tratar_erro_supabase(
      { code: '23505', message: 'duplicate' },
      'Patrimônio já existe',
    );
    expect(dup).toBeInstanceOf(FalhaServico);
    expect(dup.duplicidade).toBe(true);
    expect(dup.mensagem).toBe('Patrimônio já existe');

    const custom = tratar_erro_supabase(
      { code: 'P0001', message: 'Conflito de horário' },
      'Erro genérico',
      (msg) => `Traduzido: ${msg}`,
    );
    expect(custom.duplicidade).toBe(false);
    expect(custom.mensagem).toBe('Traduzido: Conflito de horário');

    const vazio = tratar_erro_supabase(null, 'Fallback padrão');
    expect(vazio.mensagem).toBe('Fallback padrão');
  });
});
