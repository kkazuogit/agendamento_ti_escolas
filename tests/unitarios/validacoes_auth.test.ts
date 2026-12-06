import { describe, expect, it } from 'vitest';
import {
  esquema_cadastro,
  esquema_login,
  esquema_recuperacao_senha,
  extrair_erros_zod,
} from '../../src/lib/validacoes_auth';

describe('Validações Zod de Autenticação', () => {
  it('aceita credenciais válidas no login', () => {
    const resultado = esquema_login.safeParse({
      email: 'professor@escola.local',
      senha: 'Prof@123',
    });
    expect(resultado.success).toBe(true);
  });

  it('rejeita e-mail inválido e senha curta no login', () => {
    const resultado = esquema_login.safeParse({
      email: 'invalido',
      senha: '123',
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const erros = extrair_erros_zod(resultado.error);
      expect(erros.email).toBe('Informe um e-mail válido.');
      expect(erros.senha).toBe('A senha deve ter pelo menos 6 caracteres.');
    }
  });

  it('rejeita cadastro quando as senhas não conferem', () => {
    const resultado = esquema_cadastro.safeParse({
      nome: 'Maria Silva',
      email: 'maria@escola.local',
      senha: 'Senha@123',
      confirmacao_senha: 'Outra@123',
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const erros = extrair_erros_zod(resultado.error);
      expect(erros.confirmacao_senha).toBe('As senhas não conferem.');
    }
  });

  it('aceita cadastro completo e válido', () => {
    const resultado = esquema_cadastro.safeParse({
      nome: 'Maria Silva',
      email: 'maria@escola.local',
      senha: 'Senha@123',
      confirmacao_senha: 'Senha@123',
    });
    expect(resultado.success).toBe(true);
  });

  it('rejeita senha fraca no cadastro sem letra, sem número ou menor que 8 caracteres', () => {
    const curta = esquema_cadastro.safeParse({
      nome: 'Maria Silva',
      email: 'maria@escola.local',
      senha: 'Abc123',
      confirmacao_senha: 'Abc123',
    });
    expect(curta.success).toBe(false);

    const sem_numero = esquema_cadastro.safeParse({
      nome: 'Maria Silva',
      email: 'maria@escola.local',
      senha: 'SenhaForte',
      confirmacao_senha: 'SenhaForte',
    });
    expect(sem_numero.success).toBe(false);

    const sem_letra = esquema_cadastro.safeParse({
      nome: 'Maria Silva',
      email: 'maria@escola.local',
      senha: '12345678',
      confirmacao_senha: '12345678',
    });
    expect(sem_letra.success).toBe(false);
  });

  it('valida recuperação de senha', () => {
    expect(esquema_recuperacao_senha.safeParse({ email: 'admin@escola.local' }).success).toBe(true);
    expect(esquema_recuperacao_senha.safeParse({ email: 'sem_arroba' }).success).toBe(false);
  });
});
