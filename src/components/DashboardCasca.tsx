import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Calendar, FileSpreadsheet, Laptop, LogOut } from 'lucide-react';
import { cliente_supabase } from '../lib/supabase';
import { formatar_data_hora_ptbr } from '../lib/validacoes_agendamentos';
import type { AgendamentoDetalhado, DadosPerfil, ModuloSistema } from '../types/dominio';
import { obter_hash_do_modulo, obter_modulo_do_hash } from '../lib/roteamento_hash';
import { DicaInfo } from './DicaInfo';

const ModuloAgendamentos = lazy(() =>
  import('./ModuloAgendamentos').then((modulo) => ({ default: modulo.ModuloAgendamentos })),
);
const ModuloAtivos = lazy(() =>
  import('./ModuloAtivos').then((modulo) => ({ default: modulo.ModuloAtivos })),
);
const ModuloRelatorios = lazy(() =>
  import('./ModuloRelatorios').then((modulo) => ({ default: modulo.ModuloRelatorios })),
);

interface DashboardCascaProps {
  perfil: DadosPerfil;
  ao_sair: () => void;
}

export function DashboardCasca({ perfil, ao_sair }: DashboardCascaProps) {
  const eh_admin = perfil.perfil === 'admin';
  const [modulo_ativo, set_modulo_ativo] = useState<ModuloSistema>(() =>
    obter_modulo_do_hash(window.location.hash, eh_admin),
  );
  const [agendamentos_hoje, set_agendamentos_hoje] = useState<AgendamentoDetalhado[]>([]);
  const [carregando_resumo, set_carregando_resumo] = useState(true);
  const [erro_resumo, set_erro_resumo] = useState<string | null>(null);

  const navegar_para_modulo = useCallback(
    (modulo: ModuloSistema) => {
      const modulo_destino = modulo === 'ativos' && !eh_admin ? 'inicio' : modulo;
      const novo_hash = obter_hash_do_modulo(modulo_destino);
      if (window.location.hash !== novo_hash) {
        window.location.hash = novo_hash;
      }
      set_modulo_ativo(modulo_destino);
    },
    [eh_admin],
  );

  useEffect(() => {
    function ao_alterar_hash() {
      set_modulo_ativo(obter_modulo_do_hash(window.location.hash, eh_admin));
    }

    window.addEventListener('hashchange', ao_alterar_hash);
    return () => {
      window.removeEventListener('hashchange', ao_alterar_hash);
    };
  }, [eh_admin]);

  const carregar_resumo_hoje = useCallback(async (ainda_montado: () => boolean = () => true) => {
    set_carregando_resumo(true);
    set_erro_resumo(null);
    const inicio_dia = new Date();
    inicio_dia.setHours(0, 0, 0, 0);
    const fim_dia = new Date();
    fim_dia.setHours(23, 59, 59, 999);

    try {
      const { data, error } = await cliente_supabase
        .from('agendamentos')
        .select(
          `
        id, ativo_id, usuario_id, data_inicio, data_fim, local_uso, finalidade, status, cancelado_em, excluido_em, criado_em,
        ativo:ativos(id, nome, codigo_patrimonio, categoria, status)
      `,
        )
        .eq('status', 'ativo')
        .is('excluido_em', null)
        .lt('data_inicio', fim_dia.toISOString())
        .gt('data_fim', inicio_dia.toISOString())
        .order('data_inicio', { ascending: true });

      if (!ainda_montado()) return;
      if (error) {
        set_agendamentos_hoje([]);
        set_erro_resumo('Não foi possível carregar os agendamentos de hoje.');
        set_carregando_resumo(false);
        return;
      }

      set_agendamentos_hoje(
        (data ?? []).map((item) => ({
          ...item,
          status: item.status === 'cancelado' ? 'cancelado' : 'ativo',
          ativo: item.ativo
            ? {
                ...item.ativo,
                status:
                  item.ativo.status === 'manutencao' || item.ativo.status === 'inativo'
                    ? item.ativo.status
                    : 'disponivel',
              }
            : null,
        })),
      );
      set_carregando_resumo(false);
    } catch {
      if (!ainda_montado()) return;
      set_agendamentos_hoje([]);
      set_erro_resumo('Não foi possível carregar os agendamentos de hoje.');
      set_carregando_resumo(false);
    }
  }, []);

  useEffect(() => {
    let montado = true;
    if (modulo_ativo === 'inicio') {
      void carregar_resumo_hoje(() => montado);
    }
    return () => {
      montado = false;
    };
  }, [modulo_ativo, carregar_resumo_hoje]);

  return (
    <section
      data-testid="dashboard_casca"
      className="mx-auto max-w-6xl px-4 py-8"
      aria-labelledby="titulo_dashboard"
    >
      <div className="superficie_card mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h1 id="titulo_dashboard" className="text-2xl font-bold">
            Painel de Controle
          </h1>
          <p className="texto_suave mt-1 text-sm">
            Olá, <strong data-testid="nome_usuario_logado">{perfil.nome}</strong> ({perfil.email}) —
            Perfil:{' '}
            <span
              data-testid="badge_perfil_usuario"
              className="rounded border borda_padrao px-2 py-0.5 text-xs font-semibold uppercase"
            >
              {eh_admin ? 'Administrador' : 'Usuário'}
            </span>
          </p>
        </div>

        <button
          type="button"
          data-testid="btn_sair"
          onClick={ao_sair}
          aria-label="Sair do sistema"
          className="superficie_card inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold hover:opacity-80"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sair</span>
        </button>
      </div>

      {modulo_ativo === 'inicio' ? (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            {eh_admin && (
              <article
                data-testid="card_modulo_ativos"
                className="superficie_card flex flex-col justify-between rounded-xl p-5"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <Laptop className="h-6 w-6" aria-hidden="true" />
                    <DicaInfo
                      data_testid="dica_modulo_ativos"
                      titulo="Sobre o módulo de Ativos"
                      texto="Apenas administradores podem cadastrar, editar, colocar em manutenção ou excluir ativos de TI."
                    />
                  </div>
                  <h2 className="text-lg font-bold">Ativos de TI</h2>
                  <p className="texto_suave mt-1 text-sm">
                    Gerencie notebooks, projetores, tablets e demais equipamentos da escola.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="btn_acessar_ativos"
                  onClick={() => navegar_para_modulo('ativos')}
                  className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
                >
                  Gerenciar Ativos
                </button>
              </article>
            )}

            <article
              data-testid="card_modulo_agendamentos"
              className="superficie_card flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <Calendar className="h-6 w-6" aria-hidden="true" />
                  <DicaInfo
                    data_testid="dica_modulo_agendamentos"
                    titulo="Sobre o módulo de Agendamentos"
                    texto="Reserve equipamentos disponíveis escolhendo data, horário, local de uso e finalidade, com bloqueio automático de conflitos."
                  />
                </div>
                <h2 className="text-lg font-bold">Agendamentos</h2>
                <p className="texto_suave mt-1 text-sm">
                  Consulte a grade de horários e reserve equipamentos disponíveis.
                </p>
              </div>
              <button
                type="button"
                data-testid="btn_acessar_agendamentos"
                onClick={() => navegar_para_modulo('agendamentos')}
                className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
              >
                Acessar Agendamentos
              </button>
            </article>

            <article
              data-testid="card_modulo_relatorios"
              className="superficie_card flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
                  <DicaInfo
                    data_testid="dica_modulo_relatorios"
                    titulo="Sobre o módulo de Relatórios"
                    texto="Visualize agendamentos diários, semanais ou mensais e exporte os dados em formato CSV."
                  />
                </div>
                <h2 className="text-lg font-bold">Relatórios</h2>
                <p className="texto_suave mt-1 text-sm">
                  Acompanhe a utilização dos recursos e exporte planilhas CSV.
                </p>
              </div>
              <button
                type="button"
                data-testid="btn_acessar_relatorios"
                onClick={() => navegar_para_modulo('relatorios')}
                className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
              >
                Acessar Relatórios
              </button>
            </article>
          </div>

          <section
            data-testid="resumo_agendamentos_hoje"
            className="superficie_card rounded-xl p-5"
            aria-labelledby="titulo_resumo_hoje"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="titulo_resumo_hoje" className="text-lg font-bold">
                Agendamentos de Hoje
              </h2>
              <span
                data-testid="contador_agendamentos_hoje"
                className="rounded border borda_padrao px-2.5 py-0.5 text-xs font-semibold"
              >
                {agendamentos_hoje.length} ativo(s)
              </span>
            </div>

            {carregando_resumo ? (
              <p className="texto_suave text-sm">Carregando resumo do dia...</p>
            ) : erro_resumo ? (
              <div
                role="alert"
                data-testid="erro_resumo_hoje"
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
              >
                <span>{erro_resumo}</span>
                <button
                  type="button"
                  data-testid="btn_tentar_novamente_resumo"
                  onClick={() => void carregar_resumo_hoje()}
                  className="botao_primario rounded-md px-3 py-1.5 text-xs font-semibold"
                >
                  Tentar novamente
                </button>
              </div>
            ) : agendamentos_hoje.length === 0 ? (
              <p data-testid="resumo_agendamentos_vazio" className="texto_suave text-sm">
                Nenhum agendamento previsto para hoje.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/60 text-sm">
                {agendamentos_hoje.slice(0, 5).map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div>
                      <span className="font-semibold">{item.ativo?.nome ?? 'Equipamento'}</span>
                      <span className="texto_suave ml-2 text-xs">({item.local_uso})</span>
                    </div>
                    <span className="texto_suave text-xs">
                      {formatar_data_hora_ptbr(item.data_inicio)} —{' '}
                      {formatar_data_hora_ptbr(item.data_fim)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <Suspense
          fallback={
            <p
              data-testid="carregando_modulo"
              className="p-8 text-center text-sm texto_suave"
              role="status"
            >
              Carregando módulo...
            </p>
          }
        >
          {modulo_ativo === 'ativos' ? (
            <ModuloAtivos perfil={perfil} ao_voltar={() => navegar_para_modulo('inicio')} />
          ) : modulo_ativo === 'agendamentos' ? (
            <ModuloAgendamentos perfil={perfil} ao_voltar={() => navegar_para_modulo('inicio')} />
          ) : (
            <ModuloRelatorios ao_voltar={() => navegar_para_modulo('inicio')} />
          )}
        </Suspense>
      )}
    </section>
  );
}
