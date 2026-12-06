import { z } from 'zod';

export const esquema_login = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
  senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

export const esquema_cadastro = z
  .object({
    nome: z
      .string()
      .trim()
      .min(3, 'O nome deve ter pelo menos 3 caracteres.')
      .max(120, 'O nome deve ter no máximo 120 caracteres.'),
    email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
    senha: z
      .string()
      .min(8, 'A senha deve ter pelo menos 8 caracteres.')
      .max(72, 'A senha deve ter no máximo 72 caracteres.')
      .regex(/[A-Za-zÀ-ÿ]/, 'A senha deve conter pelo menos uma letra.')
      .regex(/\d/, 'A senha deve conter pelo menos um número.'),
    confirmacao_senha: z.string().min(1, 'Confirme a senha.'),
  })
  .refine((dados) => dados.senha === dados.confirmacao_senha, {
    message: 'As senhas não conferem.',
    path: ['confirmacao_senha'],
  });

export const esquema_recuperacao_senha = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail.').email('Informe um e-mail válido.'),
});

export type DadosLogin = z.infer<typeof esquema_login>;
export type DadosCadastro = z.infer<typeof esquema_cadastro>;
export type DadosRecuperacaoSenha = z.infer<typeof esquema_recuperacao_senha>;

export function extrair_erros_zod(erro: z.ZodError): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const issue of erro.issues) {
    const campo = String(issue.path[0] ?? 'geral');
    if (!mapa[campo]) {
      mapa[campo] = issue.message;
    }
  }
  return mapa;
}
