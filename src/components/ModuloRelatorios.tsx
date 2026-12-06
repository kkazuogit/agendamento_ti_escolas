import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import { cliente_supabase } from '../lib/supabase';
import {
  agregar_metricas_relatorio,
  gerar_csv_relatorio,
  obter_data_local_iso,
  type PeriodoRelatorio,
} from '../lib/relatorios';
import {
  ROTULOS_STATUS_AGENDAMENTO,
  formatar_data_hora_ptbr,
} from '../lib/validacoes_agendamentos';
import type { AgendamentoDetalhado } from '../types/dominio';
import { DicaInfo } from './DicaInfo';

interface ModuloRelatoriosProps {
  ao_voltar: () => void;
}

const ROTULOS_PERIODO: Record<PeriodoRelatorio, string> = {
  diario: 'Diário',
  semanal: 'Semanal',
  mensal: 'Mensal',
};

export function ModuloRelatorios({ ao_voltar }: ModuloRelatoriosProps) {
  const [agendamentos, set_agendamentos] = useState<AgendamentoDetalhado[]>([]);
  const [carregando, set_carregando] = useState(true);
  const [erro_geral, set_erro_geral] = useState('');
  const [mensagem_sucesso, set_mensagem_sucesso] = useState('');
  const [periodo, set_periodo] = useState<PeriodoRelatorio>('mensal');
  const [data_referencia, set_data_referencia] = useState(() => obter_data_local_iso());

  const carregar_dados = useCallback(async () => {
    set_carregando(true);
    set_erro_geral('');

    const { data, error } = await cliente_supabase
      .from('agendamentos')
      .select(
        `
        id, ativo_id, usuario_id, data_inicio, data_fim, local_uso, finalidade, status, cancelado_em, excluido_em, criado_em,
        ativo:ativos(id, nome, codigo_patrimonio, categoria, status),
        usuario:perfis(id, nome, email)
      `,
      )
      .is('excluido_em', null)
      .order('data_inicio', { ascending: false });

    if (error) {
      set_erro_geral('Não foi possível carregar os dados para o relatório.');
    } else {
      set_agendamentos(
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
          usuario: item.usuario ?? null,
        })),
      );
    }
    set_carregando(false);
  }, []);

  useEffect(() => {
    void carregar_dados();
  }, [carregar_dados]);

  const resumo = useMemo(
    () => agregar_metricas_relatorio(agendamentos, periodo, data_referencia),
    [agendamentos, periodo, data_referencia],
  );

  function exportar_csv() {
    set_mensagem_sucesso('');
    const conteudo_csv = gerar_csv_relatorio(resumo.registros_filtrados);
    const blob = new Blob([conteudo_csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio_${periodo}_${data_referencia}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    set_mensagem_sucesso(
      `Relatório ${ROTULOS_PERIODO[periodo].toLowerCase()} exportado em CSV (${resumo.registros_filtrados.length} registro(s)).`,
    );
  }

  return (
    <section
      data-testid="modulo_relatorios"
      className="space-y-6"
      aria-labelledby="titulo_modulo_relatorios"
    >
      <div className="superficie_card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="btn_voltar_dashboard"
            onClick={ao_voltar}
            aria-label="Voltar ao painel de controle"
            className="superficie_card inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold hover:opacity-80"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar</span>
          </button>
          <div>
            <h2 id="titulo_modulo_relatorios" className="flex items-center gap-2 text-xl font-bold">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              <span>Relatórios de Utilização</span>
            </h2>
            <p className="texto_suave text-xs">
              Analise equipamentos mais utilizados, reservas por usuário e taxa de cancelamento.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="btn_exportar_csv"
          onClick={exportar_csv}
          disabled={carregando}
          aria-label="Exportar relatório em formato CSV"
          className="botao_primario inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Exportar CSV</span>
        </button>
      </div>

      {erro_geral && (
        <div
          role="alert"
          data-testid="alerta_erro_relatorios"
          className="rounded-lg border border-red-400 bg-red-50 p-3 text-sm text-red-800"
        >
          {erro_geral}
        </div>
      )}

      {mensagem_sucesso && (
        <div
          role="status"
          data-testid="alerta_sucesso_relatorios"
          className="rounded-lg border border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {mensagem_sucesso}
        </div>
      )}

      <div className="superficie_card rounded-xl p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-semibold">Período de análise</span>
              <DicaInfo
                data_testid="dica_intervalo_periodo"
                titulo="Intervalo considerado em cada período"
                texto="Diário: apenas a data selecionada (00:00 às 23:59). Semanal: segunda-feira a domingo da semana da data selecionada. Mensal: do 1º ao último dia do mês da data selecionada."
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtro de período">
              {(['diario', 'semanal', 'mensal'] as PeriodoRelatorio[]).map((opcao) => {
                const ativo = periodo === opcao;
                return (
                  <button
                    key={opcao}
                    type="button"
                    data-testid={`btn_filtro_${opcao}`}
                    aria-label={`Filtrar relatório por período ${ROTULOS_PERIODO[opcao]}`}
                    aria-pressed={ativo}
                    onClick={() => set_periodo(opcao)}
                    className={
                      ativo
                        ? 'botao_primario rounded-md px-4 py-2 text-sm font-semibold'
                        : 'superficie_card rounded-md px-4 py-2 text-sm font-semibold hover:opacity-80'
                    }
                  >
                    {ROTULOS_PERIODO[opcao]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="input_data_referencia" className="mb-1 block text-sm font-semibold">
                Data de referência
              </label>
              <input
                id="input_data_referencia"
                type="date"
                data-testid="input_data_referencia"
                aria-label="Data de referência do relatório"
                value={data_referencia}
                onChange={(e) => set_data_referencia(e.target.value)}
                className="superficie_card rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="texto_suave pb-2 text-xs">
              Intervalo: <strong data-testid="texto_intervalo_ativo">{resumo.janela.rotulo}</strong>
            </div>
          </div>
        </div>
      </div>

      {carregando ? (
        <div className="superficie_card rounded-xl p-6 text-sm texto_suave">
          Carregando indicadores do relatório...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article
              className="superficie_card rounded-xl p-4"
              data-testid="card_total_agendamentos"
            >
              <p className="texto_suave text-xs font-semibold uppercase">Total de Agendamentos</p>
              <p data-testid="valor_total_agendamentos" className="mt-2 text-2xl font-bold">
                {resumo.total_agendamentos}
              </p>
            </article>

            <article
              className="superficie_card rounded-xl p-4"
              data-testid="card_agendamentos_ativos"
            >
              <p className="texto_suave text-xs font-semibold uppercase">Agendamentos Ativos</p>
              <p data-testid="valor_agendamentos_ativos" className="mt-2 text-2xl font-bold">
                {resumo.total_ativos}
              </p>
            </article>

            <article
              className="superficie_card rounded-xl p-4"
              data-testid="card_agendamentos_cancelados"
            >
              <p className="texto_suave text-xs font-semibold uppercase">Cancelamentos</p>
              <p data-testid="valor_agendamentos_cancelados" className="mt-2 text-2xl font-bold">
                {resumo.total_cancelados}
              </p>
            </article>

            <article
              className="superficie_card rounded-xl p-4"
              data-testid="card_taxa_cancelamento"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="texto_suave text-xs font-semibold uppercase">Taxa de Cancelamento</p>
                <DicaInfo
                  data_testid="dica_taxa_cancelamento"
                  titulo="Cálculo da taxa de cancelamento"
                  texto="Percentual calculado pela divisão de agendamentos cancelados pelo total de agendamentos no período selecionado, multiplicado por 100. Quando não há agendamentos, a taxa é 0%."
                />
              </div>
              <p data-testid="valor_taxa_cancelamento" className="mt-2 text-2xl font-bold">
                {resumo.taxa_cancelamento_percentual}%
              </p>
            </article>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section
              data-testid="secao_ranking_equipamentos"
              className="superficie_card rounded-xl p-5"
              aria-labelledby="titulo_ranking_equipamentos"
            >
              <h3 id="titulo_ranking_equipamentos" className="mb-3 text-base font-bold">
                Equipamentos Mais Utilizados
              </h3>
              {resumo.ranking_ativos.length === 0 ? (
                <p data-testid="ranking_equipamentos_vazio" className="texto_suave text-sm">
                  Nenhum agendamento registrado neste período.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b borda_padrao texto_suave text-xs uppercase">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Equipamento</th>
                        <th className="py-2 pr-3">Ativos</th>
                        <th className="py-2 pr-3">Cancelados</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60">
                      {resumo.ranking_ativos.map((item, indice) => (
                        <tr key={item.ativo_id} data-testid={`linha_ranking_ativo_${indice + 1}`}>
                          <td className="py-2 pr-3 font-semibold">{indice + 1}º</td>
                          <td className="py-2 pr-3">
                            <div className="font-semibold">{item.nome}</div>
                            <div className="texto_suave text-xs">
                              {item.codigo_patrimonio} • {item.categoria}
                            </div>
                          </td>
                          <td className="py-2 pr-3">{item.ativos}</td>
                          <td className="py-2 pr-3">{item.cancelados}</td>
                          <td className="py-2 text-right font-bold">{item.total_agendamentos}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section
              data-testid="secao_agendamentos_por_usuario"
              className="superficie_card rounded-xl p-5"
              aria-labelledby="titulo_agendamentos_usuario"
            >
              <h3 id="titulo_agendamentos_usuario" className="mb-3 text-base font-bold">
                Agendamentos por Usuário
              </h3>
              {resumo.agendamentos_por_usuario.length === 0 ? (
                <p data-testid="agendamentos_usuario_vazio" className="texto_suave text-sm">
                  Nenhum usuário realizou agendamentos neste período.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b borda_padrao texto_suave text-xs uppercase">
                        <th className="py-2 pr-3">Usuário</th>
                        <th className="py-2 pr-3">Ativos</th>
                        <th className="py-2 pr-3">Cancelados</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60">
                      {resumo.agendamentos_por_usuario.map((item) => (
                        <tr key={item.usuario_id} data-testid={`linha_usuario_${item.usuario_id}`}>
                          <td className="py-2 pr-3 font-semibold">{item.nome}</td>
                          <td className="py-2 pr-3">{item.ativos}</td>
                          <td className="py-2 pr-3">{item.cancelados}</td>
                          <td className="py-2 text-right font-bold">{item.total_agendamentos}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section
            data-testid="secao_detalhes_periodo"
            className="superficie_card rounded-xl p-5"
            aria-labelledby="titulo_detalhes_periodo"
          >
            <h3 id="titulo_detalhes_periodo" className="mb-3 text-base font-bold">
              Registros do Período ({resumo.registros_filtrados.length})
            </h3>
            {resumo.registros_filtrados.length === 0 ? (
              <p data-testid="registros_periodo_vazio" className="texto_suave text-sm">
                Não há registros para exibir no intervalo selecionado.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b borda_padrao texto_suave text-xs uppercase">
                      <th className="py-2 pr-3">Equipamento</th>
                      <th className="py-2 pr-3">Usuário</th>
                      <th className="py-2 pr-3">Local</th>
                      <th className="py-2 pr-3">Início</th>
                      <th className="py-2 pr-3">Término</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {resumo.registros_filtrados.map((item) => (
                      <tr key={item.id} data-testid={`linha_relatorio_${item.id}`}>
                        <td className="py-2 pr-3 font-semibold">
                          {item.ativo?.nome ?? 'Equipamento'}
                        </td>
                        <td className="py-2 pr-3">
                          {item.usuario?.nome ?? `Usuário (${item.usuario_id.slice(0, 8)})`}
                        </td>
                        <td className="py-2 pr-3">{item.local_uso}</td>
                        <td className="py-2 pr-3">{formatar_data_hora_ptbr(item.data_inicio)}</td>
                        <td className="py-2 pr-3">{formatar_data_hora_ptbr(item.data_fim)}</td>
                        <td className="py-2">
                          <span className="rounded border borda_padrao px-2 py-0.5 text-xs font-semibold">
                            {ROTULOS_STATUS_AGENDAMENTO[item.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
