export type TamanhoFonte = 'pequeno' | 'normal' | 'grande';
export type TemaVisual = 'claro' | 'escuro';
export type DirecaoFonte = 'diminuir' | 'padrao' | 'aumentar';

export interface ConfiguracaoAcessibilidade {
  tamanho_fonte: TamanhoFonte;
  tema: TemaVisual;
  alto_contraste: boolean;
}

export const CHAVE_STORAGE_A11Y = 'agendamento_ti_acessibilidade';

export const CONFIGURACAO_A11Y_PADRAO: ConfiguracaoAcessibilidade = {
  tamanho_fonte: 'normal',
  tema: 'claro',
  alto_contraste: false,
};

const ORDEM_FONTES: TamanhoFonte[] = ['pequeno', 'normal', 'grande'];

export function ajustar_tamanho_fonte(
  atual: TamanhoFonte,
  direcao: DirecaoFonte,
): TamanhoFonte {
  if (direcao === 'padrao') {
    return 'normal';
  }
  const indice = ORDEM_FONTES.indexOf(atual);
  if (direcao === 'diminuir') {
    return ORDEM_FONTES[Math.max(0, indice - 1)];
  }
  return ORDEM_FONTES[Math.min(ORDEM_FONTES.length - 1, indice + 1)];
}

export function carregar_configuracao_a11y(): ConfiguracaoAcessibilidade {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...CONFIGURACAO_A11Y_PADRAO };
  }
  try {
    const bruto = window.localStorage.getItem(CHAVE_STORAGE_A11Y);
    if (!bruto) {
      return { ...CONFIGURACAO_A11Y_PADRAO };
    }
    const lido = JSON.parse(bruto) as Partial<ConfiguracaoAcessibilidade>;
    const tamanho_valido = ORDEM_FONTES.includes(lido.tamanho_fonte as TamanhoFonte)
      ? (lido.tamanho_fonte as TamanhoFonte)
      : 'normal';
    const tema_valido: TemaVisual =
      lido.tema === 'escuro' ? 'escuro' : 'claro';
    return {
      tamanho_fonte: tamanho_valido,
      tema: tema_valido,
      alto_contraste: Boolean(lido.alto_contraste),
    };
  } catch {
    return { ...CONFIGURACAO_A11Y_PADRAO };
  }
}

export function salvar_configuracao_a11y(
  config: ConfiguracaoAcessibilidade,
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  window.localStorage.setItem(CHAVE_STORAGE_A11Y, JSON.stringify(config));
}

export function aplicar_configuracao_a11y(
  config: ConfiguracaoAcessibilidade,
): void {
  if (typeof document === 'undefined') {
    return;
  }
  const raiz = document.documentElement;
  raiz.setAttribute('data-tamanho-fonte', config.tamanho_fonte);
  raiz.setAttribute('data-tema', config.tema);
  raiz.setAttribute('data-alto-contraste', String(config.alto_contraste));
}
