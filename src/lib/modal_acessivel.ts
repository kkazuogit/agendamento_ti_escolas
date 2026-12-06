import { useEffect, useRef, type RefObject } from 'react';

const SELETOR_FOCAVEIS =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface OpcoesModalAcessivel {
  aberto: boolean;
  ao_fechar: () => void;
  container_ref: RefObject<HTMLElement | null>;
}

/**
 * Gerencia foco inicial, focus trap com Tab, fechamento por Escape e restauração de foco ao fechar o modal.
 */
export function useModalAcessivel({
  aberto,
  ao_fechar,
  container_ref,
}: OpcoesModalAcessivel): void {
  const elemento_anterior_ref = useRef<HTMLElement | null>(null);
  const ao_fechar_ref = useRef(ao_fechar);
  ao_fechar_ref.current = ao_fechar;

  useEffect(() => {
    if (!aberto) return;

    elemento_anterior_ref.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const container = container_ref.current;
    if (container) {
      const focaveis = Array.from(container.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS));
      const primeiro = focaveis[0] ?? container;
      window.requestAnimationFrame(() => {
        primeiro.focus();
      });
    }

    function ao_pressionar_tecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        ao_fechar_ref.current();
        return;
      }

      if (evento.key !== 'Tab' || !container_ref.current) return;

      const focaveis = Array.from(
        container_ref.current.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS),
      );
      if (focaveis.length === 0) return;

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const ativo = document.activeElement;

      if (evento.shiftKey) {
        if (ativo === primeiro || !container_ref.current.contains(ativo)) {
          evento.preventDefault();
          ultimo.focus();
        }
      } else if (ativo === ultimo || !container_ref.current.contains(ativo)) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', ao_pressionar_tecla);
    return () => {
      document.removeEventListener('keydown', ao_pressionar_tecla);
      const anterior = elemento_anterior_ref.current;
      if (anterior && anterior.isConnected) {
        window.requestAnimationFrame(() => {
          anterior.focus();
        });
      }
    };
  }, [aberto, container_ref]);
}
