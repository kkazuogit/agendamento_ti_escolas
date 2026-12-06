import { useEffect, useState, useCallback } from 'react';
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

  const carregar_perfil_atual = useCallback(async () => {
    const {
      data: { session },
    } = await cliente_supabase.auth.getSession();

    if (!session?.user) {
      set_perfil(null);
      set_carregando_sessao(false);
      return;
    }

    const { data } = await cliente_supabase
      .from('perfis')
      .select('id, nome, email, perfil')
      .eq('id', session.user.id)
      .single();

    if (data) {
      set_perfil(data as DadosPerfil);
    } else {
      set_perfil({
        id: session.user.id,
        nome: (session.user.user_metadata?.nome as string) || session.user.email || 'Usuário',
        email: session.user.email || '',
        perfil: 'usuario',
      });
    }
    set_carregando_sessao(false);
  }, []);

  useEffect(() => {
    void carregar_perfil_atual();
    const {
      data: { subscription },
    } = cliente_supabase.auth.onAuthStateChange(() => {
      void carregar_perfil_atual();
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [carregar_perfil_atual]);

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
      <BarraAcessibilidade
        configuracao={config_a11y}
        ao_alterar_fonte={ao_alterar_fonte}
        ao_alternar_tema={ao_alternar_tema}
        ao_alternar_contraste={ao_alternar_contraste}
      />

      <main id="conteudo_principal">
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
