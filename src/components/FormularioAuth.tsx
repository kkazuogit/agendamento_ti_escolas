import { useState, type FormEvent } from 'react';
import { cliente_supabase } from '../lib/supabase';
import {
  esquema_cadastro,
  esquema_login,
  esquema_recuperacao_senha,
  extrair_erros_zod,
} from '../lib/validacoes_auth';
import { DicaInfo } from './DicaInfo';

type ModoAuth = 'login' | 'cadastro' | 'recuperacao';

function traduzir_erro_cadastro(erro: { code?: string; message?: string }): string {
  const codigo = (erro.code || '').toLowerCase();
  const mensagem = (erro.message || '').toLowerCase();

  if (codigo === 'user_already_exists' || mensagem.includes('already registered')) {
    return 'Este e-mail já está cadastrado. Tente fazer login ou recuperar a senha.';
  }
  if (codigo === 'weak_password' || mensagem.includes('password')) {
    return 'A senha não atende aos requisitos mínimos de segurança.';
  }
  if (codigo === 'invalid_email' || mensagem.includes('invalid email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (codigo.includes('rate_limit') || mensagem.includes('rate limit')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.';
}

interface FormularioAuthProps {
  ao_autenticar: () => void;
}

export function FormularioAuth({ ao_autenticar }: FormularioAuthProps) {
  const [modo, set_modo] = useState<ModoAuth>('login');
  const [nome, set_nome] = useState('');
  const [email, set_email] = useState('');
  const [senha, set_senha] = useState('');
  const [confirmacao_senha, set_confirmacao_senha] = useState('');
  const [erros, set_erros] = useState<Record<string, string>>({});
  const [mensagem_sucesso, set_mensagem_sucesso] = useState('');
  const [carregando, set_carregando] = useState(false);

  function trocar_modo(novo_modo: ModoAuth) {
    set_modo(novo_modo);
    set_erros({});
    set_mensagem_sucesso('');
  }

  async function enviar_login(evento: FormEvent) {
    evento.preventDefault();
    set_erros({});
    set_mensagem_sucesso('');

    const validacao = esquema_login.safeParse({ email, senha });
    if (!validacao.success) {
      set_erros(extrair_erros_zod(validacao.error));
      return;
    }

    set_carregando(true);
    const { error } = await cliente_supabase.auth.signInWithPassword({
      email: validacao.data.email,
      password: validacao.data.senha,
    });
    set_carregando(false);

    if (error) {
      set_erros({ geral: 'E-mail ou senha inválidos.' });
      return;
    }
    ao_autenticar();
  }

  async function enviar_cadastro(evento: FormEvent) {
    evento.preventDefault();
    set_erros({});
    set_mensagem_sucesso('');

    const validacao = esquema_cadastro.safeParse({
      nome,
      email,
      senha,
      confirmacao_senha,
    });
    if (!validacao.success) {
      set_erros(extrair_erros_zod(validacao.error));
      return;
    }

    set_carregando(true);
    const { error } = await cliente_supabase.auth.signUp({
      email: validacao.data.email,
      password: validacao.data.senha,
      options: {
        data: { nome: validacao.data.nome },
      },
    });
    set_carregando(false);

    if (error) {
      set_erros({ geral: traduzir_erro_cadastro(error) });
      return;
    }

    set_mensagem_sucesso('Cadastro realizado com sucesso! Você já pode entrar.');
    set_senha('');
    set_confirmacao_senha('');
  }

  async function enviar_recuperacao(evento: FormEvent) {
    evento.preventDefault();
    set_erros({});
    set_mensagem_sucesso('');

    const validacao = esquema_recuperacao_senha.safeParse({ email });
    if (!validacao.success) {
      set_erros(extrair_erros_zod(validacao.error));
      return;
    }

    set_carregando(true);
    const { error } = await cliente_supabase.auth.resetPasswordForEmail(validacao.data.email);
    set_carregando(false);

    if (error) {
      set_erros({ geral: 'Erro ao solicitar recuperação de senha.' });
      return;
    }

    set_mensagem_sucesso('Se o e-mail estiver cadastrado, as instruções foram enviadas.');
  }

  return (
    <section aria-labelledby="titulo_autenticacao" className="mx-auto mt-10 max-w-md px-4">
      <div className="superficie_card rounded-xl p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 id="titulo_autenticacao" className="text-xl font-bold">
            {modo === 'login' && 'Entrar no Sistema'}
            {modo === 'cadastro' && 'Criar Conta'}
            {modo === 'recuperacao' && 'Recuperar Senha'}
          </h1>
          <DicaInfo
            data_testid="dica_autenticacao"
            titulo="Ajuda sobre acesso"
            texto="Use sua conta institucional para agendar equipamentos de TI. Novos cadastros recebem o perfil padrão de usuário."
          />
        </div>

        {erros.geral && (
          <div
            role="alert"
            data-testid="mensagem_erro_auth"
            className="mb-4 rounded-md border border-red-500 p-3 text-sm texto_erro"
          >
            {erros.geral}
          </div>
        )}

        {mensagem_sucesso && (
          <div
            role="status"
            data-testid="mensagem_sucesso_auth"
            className="mb-4 rounded-md border border-green-600 p-3 text-sm texto_sucesso"
          >
            {mensagem_sucesso}
          </div>
        )}

        {modo === 'login' && (
          <form data-testid="form_login" onSubmit={enviar_login} noValidate className="space-y-4">
            <div>
              <label htmlFor="login_email" className="mb-1 block text-sm font-medium">
                E-mail
              </label>
              <input
                id="login_email"
                data-testid="input_email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => set_email(e.target.value)}
                aria-invalid={Boolean(erros.email)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="professor@escola.local"
              />
              {erros.email && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="login_senha" className="mb-1 block text-sm font-medium">
                Senha
              </label>
              <input
                id="login_senha"
                data-testid="input_senha"
                type="password"
                autoComplete="current-password"
                value={senha}
                onChange={(e) => set_senha(e.target.value)}
                aria-invalid={Boolean(erros.senha)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="••••••"
              />
              {erros.senha && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.senha}
                </p>
              )}
            </div>

            <button
              type="submit"
              data-testid="btn_entrar"
              disabled={carregando}
              className="botao_primario w-full rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {carregando ? 'Entrando...' : 'Entrar'}
            </button>

            <div className="flex flex-wrap justify-between gap-2 pt-2 text-xs">
              <button
                type="button"
                data-testid="link_ir_cadastro"
                onClick={() => trocar_modo('cadastro')}
                className="underline hover:opacity-80"
              >
                Criar nova conta
              </button>
              <button
                type="button"
                data-testid="link_ir_recuperacao"
                onClick={() => trocar_modo('recuperacao')}
                className="underline hover:opacity-80"
              >
                Esqueci minha senha
              </button>
            </div>
          </form>
        )}

        {modo === 'cadastro' && (
          <form
            data-testid="form_cadastro"
            onSubmit={enviar_cadastro}
            noValidate
            className="space-y-4"
          >
            <div>
              <label htmlFor="cadastro_nome" className="mb-1 block text-sm font-medium">
                Nome completo
              </label>
              <input
                id="cadastro_nome"
                data-testid="input_nome"
                type="text"
                autoComplete="name"
                value={nome}
                onChange={(e) => set_nome(e.target.value)}
                aria-invalid={Boolean(erros.nome)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="Maria Silva"
              />
              {erros.nome && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.nome}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="cadastro_email" className="mb-1 block text-sm font-medium">
                E-mail
              </label>
              <input
                id="cadastro_email"
                data-testid="input_email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => set_email(e.target.value)}
                aria-invalid={Boolean(erros.email)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              />
              {erros.email && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.email}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1.5">
                <label htmlFor="cadastro_senha" className="block text-sm font-medium">
                  Senha
                </label>
                <DicaInfo
                  data_testid="dica_senha_cadastro"
                  titulo="Regras da senha"
                  texto="A senha deve conter no mínimo 8 e no máximo 72 caracteres, com pelo menos uma letra e um número."
                />
              </div>
              <input
                id="cadastro_senha"
                data-testid="input_senha"
                type="password"
                autoComplete="new-password"
                value={senha}
                onChange={(e) => set_senha(e.target.value)}
                aria-invalid={Boolean(erros.senha)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              />
              {erros.senha && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.senha}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="cadastro_confirmacao" className="mb-1 block text-sm font-medium">
                Confirmar senha
              </label>
              <input
                id="cadastro_confirmacao"
                data-testid="input_confirmacao_senha"
                type="password"
                autoComplete="new-password"
                value={confirmacao_senha}
                onChange={(e) => set_confirmacao_senha(e.target.value)}
                aria-invalid={Boolean(erros.confirmacao_senha)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              />
              {erros.confirmacao_senha && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.confirmacao_senha}
                </p>
              )}
            </div>

            <button
              type="submit"
              data-testid="btn_cadastrar"
              disabled={carregando}
              className="botao_primario w-full rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {carregando ? 'Cadastrando...' : 'Cadastrar'}
            </button>

            <div className="pt-2 text-center text-xs">
              <button
                type="button"
                data-testid="link_ir_login"
                onClick={() => trocar_modo('login')}
                className="underline hover:opacity-80"
              >
                Já tenho conta — voltar ao login
              </button>
            </div>
          </form>
        )}

        {modo === 'recuperacao' && (
          <form
            data-testid="form_recuperacao"
            onSubmit={enviar_recuperacao}
            noValidate
            className="space-y-4"
          >
            <div>
              <label htmlFor="recuperacao_email" className="mb-1 block text-sm font-medium">
                E-mail cadastrado
              </label>
              <input
                id="recuperacao_email"
                data-testid="input_email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => set_email(e.target.value)}
                aria-invalid={Boolean(erros.email)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              />
              {erros.email && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros.email}
                </p>
              )}
            </div>

            <button
              type="submit"
              data-testid="btn_enviar_recuperacao"
              disabled={carregando}
              className="botao_primario w-full rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {carregando ? 'Enviando...' : 'Enviar instruções'}
            </button>

            <div className="pt-2 text-center text-xs">
              <button
                type="button"
                data-testid="link_voltar_login"
                onClick={() => trocar_modo('login')}
                className="underline hover:opacity-80"
              >
                Voltar ao login
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
