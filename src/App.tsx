import { useEffect, useState, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { BarraAcessibilidade } from './components/BarraAcessibilidade';
import { DashboardCasca } from './components/DashboardCasca';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FormularioAuth } from './components/FormularioAuth';
import {
  ajustar_tamanho_fonte,
  aplicar_configuracao_a11y,
  carregar_configuracao_a11y,
  salvar_configuracao_a11y,
  type ConfiguracaoAcessibilidade,
  type DirecaoFonte,
} from './lib/acessibilidade';
import { cliente_supabase } from './lib/supabase';
import type { DadosPerfil } from './types/dominio';

export function App() {
  const [config_a11y, set_config_a11y] = useState<ConfiguracaoAcessibilidade>(() =>
    carregar_configuracao_a11y(),
  );
  const [perfil, set_perfil] = useState<DadosPerfil | null>(null);
  const [carregando_sessao, set_carregando_sessao] = useState(true);

  useEffect(() => {
    aplicar_configuracao_a11y(config_a11y);
    salvar_configuracao_a11y(config_a11y);
  }, [config_a11y]);

  const sincronizar_perfil_sessao = useCallback(async (sessao: Session | null) => {
    if (!sessao?.user) {
      set_perfil(null);
      set_carregando_sessao(false);
      return;
    }

    const { data } = await cliente_supabase
      .from('perfis')
      .select('id, nome, email, perfil')
      .eq('id', sessao.user.id)
      .single();

    if (data) {
      set_perfil({
        id: data.id,
        nome: data.nome,
        email: data.email,
        perfil: data.perfil === 'admin' ? 'admin' : 'usuario',
      });
    } else {
      set_perfil({
        id: sessao.user.id,
        nome: (sessao.user.user_metadata?.nome as string) || sessao.user.email || 'Usuário',
        email: sessao.user.email || '',
        perfil: 'usuario',
      });
    }
    set_carregando_sessao(false);
  }, []);

  const carregar_perfil_atual = useCallback(async () => {
    const {
      data: { session },
    } = await cliente_supabase.auth.getSession();
    await sincronizar_perfil_sessao(session);
  }, [sincronizar_perfil_sessao]);

  useEffect(() => {
    const {
      data: { subscription },
    } = cliente_supabase.auth.onAuthStateChange((_evento, sessao) => {
      void sincronizar_perfil_sessao(sessao);
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [sincronizar_perfil_sessao]);

  function ao_alterar_fonte(direcao: DirecaoFonte) {
    set_config_a11y((anterior) => ({
      ...anterior,
      tamanho_fonte: ajustar_tamanho_fonte(anterior.tamanho_fonte, direcao),
    }));
  }

  function ao_alternar_tema() {
    set_config_a11y((anterior) => ({
      ...anterior,
      tema: anterior.tema === 'claro' ? 'escuro' : 'claro',
    }));
  }

  function ao_alternar_contraste() {
    set_config_a11y((anterior) => ({
      ...anterior,
      alto_contraste: !anterior.alto_contraste,
    }));
  }

  async function ao_sair() {
    await cliente_supabase.auth.signOut();
    set_perfil(null);
  }

  return (
    <div className="min-h-screen">
      <a
        href="#conteudo_principal"
        data-testid="skip_link_conteudo"
        className="botao_primario sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>
      <BarraAcessibilidade
        configuracao={config_a11y}
        ao_alterar_fonte={ao_alterar_fonte}
        ao_alternar_tema={ao_alternar_tema}
        ao_alternar_contraste={ao_alternar_contraste}
      />

      <main id="conteudo_principal" tabIndex={-1}>
        <ErrorBoundary>
          {carregando_sessao ? (
            <p className="p-8 text-center text-sm texto_suave" role="status">
              Carregando sessão...
            </p>
          ) : perfil ? (
            <DashboardCasca perfil={perfil} ao_sair={ao_sair} />
          ) : (
            <FormularioAuth ao_autenticar={carregar_perfil_atual} />
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default App;
