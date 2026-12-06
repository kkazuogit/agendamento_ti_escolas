import { useCallback, useEffect, useState } from 'react';
import { Calendar, FileSpreadsheet, Laptop, LogOut, ArrowLeft } from 'lucide-react';
import { cliente_supabase } from '../lib/supabase';
import { formatar_data_hora_ptbr } from '../lib/validacoes_agendamentos';
import type { AgendamentoDetalhado, DadosPerfil, ModuloSistema } from '../types/dominio';
import { DicaInfo } from './DicaInfo';
import { ModuloAgendamentos } from './ModuloAgendamentos';
import { ModuloAtivos } from './ModuloAtivos';

interface DashboardCascaProps {
  perfil: DadosPerfil;
  ao_sair: () => void;
}

export function DashboardCasca({ perfil, ao_sair }: DashboardCascaProps) {
  const [modulo_ativo, set_modulo_ativo] = useState<ModuloSistema>('inicio');
  const [agendamentos_hoje, set_agendamentos_hoje] = useState<AgendamentoDetalhado[]>([]);
  const [carregando_resumo, set_carregando_resumo] = useState(true);
  const eh_admin = perfil.perfil === 'admin';

  const carregar_resumo_hoje = useCallback(async () => {
    set_carregando_resumo(true);
    const inicio_dia = new Date();
    inicio_dia.setHours(0, 0, 0, 0);
    const fim_dia = new Date();
    fim_dia.setHours(23, 59, 59, 999);

    const { data } = await cliente_supabase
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

    set_agendamentos_hoje((data as unknown as AgendamentoDetalhado[]) || []);
    set_carregando_resumo(false);
  }, []);

  useEffect(() => {
    if (modulo_ativo === 'inicio') {
      void carregar_resumo_hoje();
    }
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
            Olá, <strong data-testid="nome_usuario_logado">{perfil.nome}</strong> ({perfil.email}) — Perfil:{' '}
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
                onClick={() => set_modulo_ativo('ativos')}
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
              onClick={() => set_modulo_ativo('agendamentos')}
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
              onClick={() => set_modulo_ativo('relatorios')}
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
            ) : agendamentos_hoje.length === 0 ? (
              <p data-testid="resumo_agendamentos_vazio" className="texto_suave text-sm">
                Nenhum agendamento previsto para hoje.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/60 text-sm">
                {agendamentos_hoje.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-semibold">{item.ativo?.nome ?? 'Equipamento'}</span>
                      <span className="texto_suave ml-2 text-xs">({item.local_uso})</span>
                    </div>
                    <span className="texto_suave text-xs">
                      {formatar_data_hora_ptbr(item.data_inicio)} — {formatar_data_hora_ptbr(item.data_fim)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : modulo_ativo === 'ativos' ? (
        <ModuloAtivos
          perfil={perfil}
          ao_voltar={() => set_modulo_ativo('inicio')}
        />
      ) : modulo_ativo === 'agendamentos' ? (
        <ModuloAgendamentos
          perfil={perfil}
          ao_voltar={() => set_modulo_ativo('inicio')}
        />
      ) : (
        <div
          data-testid="painel_modulo_placeholder"
          className="superficie_card rounded-xl p-6"
        >
          <button
            type="button"
            data-testid="btn_voltar_dashboard"
            onClick={() => set_modulo_ativo('inicio')}
            className="superficie_card mb-4 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold hover:opacity-80"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao painel</span>
          </button>
          <h2 className="text-xl font-bold capitalize">Módulo: {modulo_ativo}</h2>
          <p className="texto_suave mt-2 text-sm">
            Estrutura base pronta. As funcionalidades completas deste módulo serão entregues nas próximas etapas.
          </p>
        </div>
      )}
    </section>
  );
}
