import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHAVE_STORAGE_A11Y,
  CONFIGURACAO_A11Y_PADRAO,
  ajustar_tamanho_fonte,
  aplicar_configuracao_a11y,
  carregar_configuracao_a11y,
  salvar_configuracao_a11y,
} from '../../src/lib/acessibilidade';

describe('Lógica de Acessibilidade (A11y)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-tamanho-fonte');
    document.documentElement.removeAttribute('data-tema');
    document.documentElement.removeAttribute('data-alto-contraste');
  });

  it('ajusta tamanho da fonte respeitando os limites', () => {
    expect(ajustar_tamanho_fonte('normal', 'aumentar')).toBe('grande');
    expect(ajustar_tamanho_fonte('grande', 'aumentar')).toBe('grande');
    expect(ajustar_tamanho_fonte('normal', 'diminuir')).toBe('pequeno');
    expect(ajustar_tamanho_fonte('pequeno', 'diminuir')).toBe('pequeno');
    expect(ajustar_tamanho_fonte('grande', 'padrao')).toBe('normal');
  });

  it('persiste e carrega preferências no localStorage', () => {
    expect(carregar_configuracao_a11y()).toEqual(CONFIGURACAO_A11Y_PADRAO);

    const personalizada = {
      tamanho_fonte: 'grande' as const,
      tema: 'escuro' as const,
      alto_contraste: true,
    };
    salvar_configuracao_a11y(personalizada);
    expect(carregar_configuracao_a11y()).toEqual(personalizada);
  });

  it('retorna padrão quando localStorage contém JSON inválido', () => {
    window.localStorage.setItem(CHAVE_STORAGE_A11Y, '{json_quebrado');
    expect(carregar_configuracao_a11y()).toEqual(CONFIGURACAO_A11Y_PADRAO);
  });

  it('aplica atributos de acessibilidade no elemento raiz do documento', () => {
    aplicar_configuracao_a11y({
      tamanho_fonte: 'pequeno',
      tema: 'escuro',
      alto_contraste: true,
    });

    expect(document.documentElement.getAttribute('data-tamanho-fonte')).toBe('pequeno');
    expect(document.documentElement.getAttribute('data-tema')).toBe('escuro');
    expect(document.documentElement.getAttribute('data-alto-contraste')).toBe('true');
  });
});
