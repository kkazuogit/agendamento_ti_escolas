export interface ErroServico {
  mensagem: string;
  codigo?: string;
  duplicidade?: boolean;
  conflito_versao?: boolean;
}

export class FalhaServico extends Error {
  readonly mensagem: string;
  readonly codigo?: string;
  readonly duplicidade: boolean;
  readonly conflito_versao: boolean;

  constructor(detalhes: ErroServico) {
    super(detalhes.mensagem);
    this.name = 'FalhaServico';
    this.mensagem = detalhes.mensagem;
    this.codigo = detalhes.codigo;
    this.duplicidade = Boolean(detalhes.duplicidade);
    this.conflito_versao = Boolean(detalhes.conflito_versao);
  }
}

export function tratar_erro_supabase(
  erro: { code?: string; message?: string } | null | undefined,
  mensagem_padrao: string,
  tradutor?: (mensagem: string) => string,
): FalhaServico {
  if (!erro) {
    return new FalhaServico({ mensagem: mensagem_padrao });
  }

  if (erro.code === '23505') {
    return new FalhaServico({
      mensagem: mensagem_padrao,
      codigo: erro.code,
      duplicidade: true,
    });
  }

  const mensagem_traduzida = tradutor
    ? tradutor(erro.message || '')
    : erro.message || mensagem_padrao;

  return new FalhaServico({
    mensagem: mensagem_traduzida || mensagem_padrao,
    codigo: erro.code,
  });
}
