import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarPlus, RotateCcw, XCircle } from 'lucide-react';
import { useModalAcessivel } from '../lib/modal_acessivel';
import { extrair_erros_zod } from '../lib/validacoes_auth';
import {
  ROTULOS_STATUS_AGENDAMENTO,
  criar_esquema_agendamento,
  filtrar_agendamentos,
  formatar_data_hora_ptbr,
} from '../lib/validacoes_agendamentos';
import {
  LIMITE_PAGINA_AGENDAMENTOS_PADRAO,
  cancelar_agendamento,
  criar_agendamento_registro,
  listar_agendamentos,
  listar_ativos_disponiveis,
  reativar_agendamento,
} from '../services/agendamentos_servico';
import { FalhaServico } from '../services/erro_servico';
import type { AgendamentoDetalhado, Ativo, DadosPerfil, StatusAgendamento } from '../types/dominio';
import { DicaInfo } from './DicaInfo';

interface ModuloAgendamentosProps {
  perfil: DadosPerfil;
  ao_voltar: () => void;
}

export function ModuloAgendamentos({ perfil, ao_voltar }: ModuloAgendamentosProps) {
  const eh_admin = perfil.perfil === 'admin';
  const [ativos_disponiveis, set_ativos_disponiveis] = useState<Ativo[]>([]);
  const [agendamentos, set_agendamentos] = useState<AgendamentoDetalhado[]>([]);
  const [carregando, set_carregando] = useState(true);
  const [salvando, set_salvando] = useState(false);
  const [erro_geral, set_erro_geral] = useState('');
  const [mensagem_sucesso, set_mensagem_sucesso] = useState('');

  const [ativo_id, set_ativo_id] = useState('');
  const [data_inicio, set_data_inicio] = useState('');
  const [data_fim, set_data_fim] = useState('');
  const [local_uso, set_local_uso] = useState('');
  const [finalidade, set_finalidade] = useState('');
  const [erros_form, set_erros_form] = useState<Record<string, string>>({});

  const [escopo, set_escopo] = useState<'todos' | 'meus'>('todos');
  const [filtro_status, set_filtro_status] = useState<'todos' | StatusAgendamento>('ativo');
  const [busca, set_busca] = useState('');
  const [filtro_data, set_filtro_data] = useState('');

  const [agendamento_para_cancelar, set_agendamento_para_cancelar] =
    useState<AgendamentoDetalhado | null>(null);
  const [agendamento_desfazer, set_agendamento_desfazer] = useState<AgendamentoDetalhado | null>(
    null,
  );
  const [pagina, set_pagina] = useState(1);
  const [total_agendamentos, set_total_agendamentos] = useState(0);
  const timer_desfazer_ref = useRef<number | null>(null);
  const modal_cancelamento_ref = useRef<HTMLDivElement | null>(null);

  useModalAcessivel({
    aberto: Boolean(agendamento_para_cancelar),
    ao_fechar: () => set_agendamento_para_cancelar(null),
    container_ref: modal_cancelamento_ref,
  });

  const carregar_dados = useCallback(async () => {
    set_carregando(true);
    set_erro_geral('');

    try {
      const [ativos_lista, resultado_agendamentos] = await Promise.all([
        listar_ativos_disponiveis(),
        listar_agendamentos(pagina, LIMITE_PAGINA_AGENDAMENTOS_PADRAO),
      ]);
      set_ativos_disponiveis(ativos_lista);
      set_agendamentos(resultado_agendamentos.itens);
      set_total_agendamentos(resultado_agendamentos.total);
    } catch (erro) {
      set_erro_geral(
        erro instanceof FalhaServico
          ? erro.mensagem
          : 'Não foi possível carregar os dados de agendamento.',
      );
    } finally {
      set_carregando(false);
    }
  }, [pagina]);

  useEffect(() => {
    void carregar_dados();
    return () => {
      if (timer_desfazer_ref.current !== null) {
        window.clearTimeout(timer_desfazer_ref.current);
      }
    };
  }, [carregar_dados]);

  const agendamentos_filtrados = useMemo(
    () => filtrar_agendamentos(agendamentos, escopo, perfil.id, filtro_status, busca, filtro_data),
    [agendamentos, escopo, perfil.id, filtro_status, busca, filtro_data],
  );

  function limpar_formulario() {
    set_ativo_id('');
    set_data_inicio('');
    set_data_fim('');
    set_local_uso('');
    set_finalidade('');
    set_erros_form({});
  }

  async function criar_agendamento(evento: FormEvent) {
    evento.preventDefault();
    set_erros_form({});
    set_erro_geral('');
    set_mensagem_sucesso('');

    const esquema = criar_esquema_agendamento(new Date());
    const validacao = esquema.safeParse({
      ativo_id,
      data_inicio,
      data_fim,
      local_uso,
      finalidade,
    });

    if (!validacao.success) {
      set_erros_form(extrair_erros_zod(validacao.error));
      return;
    }

    set_salvando(true);
    try {
      await criar_agendamento_registro({
        ativo_id: validacao.data.ativo_id,
        usuario_id: perfil.id,
        data_inicio: new Date(validacao.data.data_inicio).toISOString(),
        data_fim: new Date(validacao.data.data_fim).toISOString(),
        local_uso: validacao.data.local_uso,
        finalidade: validacao.data.finalidade,
      });
    } catch (erro) {
      set_salvando(false);
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Erro ao realizar agendamento.',
      );
      return;
    }
    set_salvando(false);

    set_mensagem_sucesso('Agendamento realizado com sucesso.');
    limpar_formulario();
    await carregar_dados();
  }

  async function confirmar_cancelamento() {
    if (!agendamento_para_cancelar) return;

    const alvo = agendamento_para_cancelar;
    set_salvando(true);
    set_erro_geral('');
    set_mensagem_sucesso('');

    try {
      await cancelar_agendamento(alvo.id, alvo.atualizado_em);
    } catch (erro) {
      set_salvando(false);
      set_agendamento_para_cancelar(null);
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Não foi possível cancelar o agendamento.',
      );
      return;
    }

    set_salvando(false);
    set_agendamento_para_cancelar(null);

    set_agendamento_desfazer(alvo);
    if (timer_desfazer_ref.current !== null) {
      window.clearTimeout(timer_desfazer_ref.current);
    }
    timer_desfazer_ref.current = window.setTimeout(() => {
      set_agendamento_desfazer(null);
      timer_desfazer_ref.current = null;
    }, 5000);

    set_mensagem_sucesso('Agendamento cancelado.');
    await carregar_dados();
  }

  async function desfazer_cancelamento() {
    if (!agendamento_desfazer) return;
    const alvo = agendamento_desfazer;

    if (timer_desfazer_ref.current !== null) {
      window.clearTimeout(timer_desfazer_ref.current);
      timer_desfazer_ref.current = null;
    }
    set_agendamento_desfazer(null);
    set_erro_geral('');
    set_mensagem_sucesso('');

    try {
      await reativar_agendamento(alvo.id);
    } catch (erro) {
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Não foi possível desfazer o cancelamento.',
      );
      return;
    }

    set_mensagem_sucesso('Cancelamento desfeito com sucesso.');
    await carregar_dados();
  }

  return (
    <section
      data-testid="modulo_agendamentos"
      className="space-y-6"
      aria-labelledby="titulo_modulo_agendamentos"
    >
      <div className="superficie_card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <button
            type="button"
            data-testid="btn_voltar_dashboard"
            onClick={ao_voltar}
            className="mb-2 inline-flex items-center gap-2 text-sm font-semibold underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao Painel</span>
          </button>
          <div className="flex items-center gap-2">
            <h2 id="titulo_modulo_agendamentos" className="text-xl font-bold">
              Agendamento de Equipamentos
            </h2>
            <DicaInfo
              data_testid="dica_regra_agendamento"
              titulo="Regras de Agendamento e Conflito"
              texto="Selecione um equipamento disponível e um horário futuro (término posterior ao início). Conflitos no mesmo intervalo são bloqueados automaticamente, mas horários encostados (ex: 08:00-09:00 e 09:00-10:00) são permitidos."
            />
          </div>
          <p className="texto_suave text-sm">
            Reserve equipamentos de TI para aulas, eventos e laboratórios sem risco de duplicidade.
          </p>
        </div>
      </div>

      {erro_geral && (
        <div
          role="alert"
          data-testid="alerta_erro_agendamento"
          className="rounded-lg border border-red-400 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {erro_geral}
        </div>
      )}

      {mensagem_sucesso && (
        <div
          role="status"
          data-testid="alerta_sucesso_agendamento"
          className="rounded-lg border border-emerald-400 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {mensagem_sucesso}
        </div>
      )}

      <form
        data-testid="form_agendamento"
        onSubmit={criar_agendamento}
        className="superficie_card space-y-4 rounded-xl p-5"
        noValidate
      >
        <h3 className="text-lg font-bold">Novo Agendamento</h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="select_ativo" className="mb-1 block text-sm font-medium">
              Equipamento disponível
            </label>
            <select
              id="select_ativo"
              data-testid="select_ativo"
              value={ativo_id}
              onChange={(e) => set_ativo_id(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            >
              <option value="">Selecione um equipamento...</option>
              {ativos_disponiveis.map((ativo) => (
                <option key={ativo.id} value={ativo.id}>
                  {ativo.nome} ({ativo.codigo_patrimonio})
                </option>
              ))}
            </select>
            {erros_form.ativo_id && (
              <p data-testid="erro_campo_ativo_id" className="mt-1 text-xs text-red-600">
                {erros_form.ativo_id}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="input_local_uso" className="mb-1 block text-sm font-medium">
              Local de uso
            </label>
            <input
              id="input_local_uso"
              data-testid="input_local_uso"
              type="text"
              value={local_uso}
              onChange={(e) => set_local_uso(e.target.value)}
              placeholder="Ex: Sala 102 / Auditório"
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
            {erros_form.local_uso && (
              <p data-testid="erro_campo_local_uso" className="mt-1 text-xs text-red-600">
                {erros_form.local_uso}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="input_data_inicio" className="mb-1 block text-sm font-medium">
              Data e hora de início
            </label>
            <input
              id="input_data_inicio"
              data-testid="input_data_inicio"
              type="datetime-local"
              value={data_inicio}
              onChange={(e) => set_data_inicio(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
            {erros_form.data_inicio && (
              <p data-testid="erro_campo_data_inicio" className="mt-1 text-xs text-red-600">
                {erros_form.data_inicio}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="input_data_fim" className="mb-1 block text-sm font-medium">
              Data e hora de término
            </label>
            <input
              id="input_data_fim"
              data-testid="input_data_fim"
              type="datetime-local"
              value={data_fim}
              onChange={(e) => set_data_fim(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
            {erros_form.data_fim && (
              <p data-testid="erro_campo_data_fim" className="mt-1 text-xs text-red-600">
                {erros_form.data_fim}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="input_finalidade" className="mb-1 block text-sm font-medium">
              Finalidade
            </label>
            <input
              id="input_finalidade"
              data-testid="input_finalidade"
              type="text"
              value={finalidade}
              onChange={(e) => set_finalidade(e.target.value)}
              placeholder="Ex: Aula prática de programação"
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
            {erros_form.finalidade && (
              <p data-testid="erro_campo_finalidade" className="mt-1 text-xs text-red-600">
                {erros_form.finalidade}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            data-testid="btn_agendar"
            disabled={salvando}
            className="botao_primario inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            <span>{salvando ? 'Agendando...' : 'Agendar Equipamento'}</span>
          </button>
        </div>
      </form>

      <div className="superficie_card rounded-xl p-5">
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="input_busca_agendamento" className="mb-1 block text-xs font-semibold">
              Buscar
            </label>
            <input
              id="input_busca_agendamento"
              data-testid="input_busca_agendamento"
              type="search"
              value={busca}
              onChange={(e) => set_busca(e.target.value)}
              placeholder="Ativo, local ou data..."
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="filtro_escopo_agendamento" className="mb-1 block text-xs font-semibold">
              Exibição
            </label>
            <select
              id="filtro_escopo_agendamento"
              data-testid="filtro_escopo_agendamento"
              value={escopo}
              onChange={(e) => set_escopo(e.target.value as 'todos' | 'meus')}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            >
              <option value="todos">Todos os agendamentos</option>
              <option value="meus">Meus agendamentos</option>
            </select>
          </div>

          <div>
            <label htmlFor="filtro_status_agendamento" className="mb-1 block text-xs font-semibold">
              Status
            </label>
            <select
              id="filtro_status_agendamento"
              data-testid="filtro_status_agendamento"
              value={filtro_status}
              onChange={(e) => set_filtro_status(e.target.value as 'todos' | StatusAgendamento)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            >
              <option value="ativo">Somente ativos</option>
              <option value="cancelado">Cancelados</option>
              <option value="todos">Todos</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="input_filtro_data_agendamento"
              className="mb-1 block text-xs font-semibold"
            >
              Data específica
            </label>
            <input
              id="input_filtro_data_agendamento"
              data-testid="input_filtro_data_agendamento"
              type="date"
              value={filtro_data}
              onChange={(e) => set_filtro_data(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        {carregando ? (
          <p data-testid="carregando_agendamentos" className="texto_suave text-sm">
            Carregando agendamentos...
          </p>
        ) : agendamentos_filtrados.length === 0 ? (
          <p data-testid="lista_agendamentos_vazia" className="texto_suave text-sm">
            Nenhum agendamento encontrado para os filtros selecionados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table
              data-testid="tabela_agendamentos"
              className="w-full border-collapse text-left text-sm"
            >
              <thead>
                <tr className="border-b borda_padrao">
                  <th className="py-2 pr-3 font-semibold">Equipamento</th>
                  <th className="py-2 pr-3 font-semibold">Início</th>
                  <th className="py-2 pr-3 font-semibold">Término</th>
                  <th className="py-2 pr-3 font-semibold">Local / Finalidade</th>
                  <th className="py-2 pr-3 font-semibold">Responsável</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {agendamentos_filtrados.map((item) => {
                  const pode_cancelar =
                    item.status === 'ativo' && (item.usuario_id === perfil.id || eh_admin);

                  return (
                    <tr
                      key={item.id}
                      data-testid={`linha_agendamento_${item.id}`}
                      className="border-b borda_padrao"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{item.ativo?.nome ?? 'Equipamento'}</div>
                        <div className="texto_suave text-xs font-mono">
                          {item.ativo?.codigo_patrimonio ?? ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {formatar_data_hora_ptbr(item.data_inicio)}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {formatar_data_hora_ptbr(item.data_fim)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{item.local_uso}</div>
                        <div className="texto_suave text-xs">{item.finalidade}</div>
                      </td>
                      <td className="py-2.5 pr-3">{item.usuario?.nome ?? 'Usuário'}</td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded border borda_padrao px-2 py-0.5 text-xs font-semibold">
                          {ROTULOS_STATUS_AGENDAMENTO[item.status]}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {pode_cancelar ? (
                          <button
                            type="button"
                            data-testid={`btn_cancelar_agendamento_${item.id}`}
                            onClick={() => set_agendamento_para_cancelar(item)}
                            aria-label={`Cancelar agendamento de ${item.ativo?.nome ?? 'equipamento'}`}
                            className="inline-flex items-center gap-1 rounded border border-red-400 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancelar</span>
                          </button>
                        ) : (
                          <span className="texto_suave text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total_agendamentos > LIMITE_PAGINA_AGENDAMENTOS_PADRAO && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className="texto_suave">
              Página {pagina} de {Math.ceil(total_agendamentos / LIMITE_PAGINA_AGENDAMENTOS_PADRAO)}{' '}
              ({total_agendamentos} agendamentos)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="btn_pagina_anterior_agendamentos"
                disabled={pagina <= 1}
                onClick={() => set_pagina((p) => Math.max(1, p - 1))}
                className="superficie_card rounded px-3 py-1 font-semibold disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                data-testid="btn_proxima_pagina_agendamentos"
                disabled={
                  pagina >= Math.ceil(total_agendamentos / LIMITE_PAGINA_AGENDAMENTOS_PADRAO)
                }
                onClick={() => set_pagina((p) => p + 1)}
                className="superficie_card rounded px-3 py-1 font-semibold disabled:opacity-50"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {agendamento_para_cancelar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo_modal_cancelamento"
          data-testid="modal_confirmacao_cancelamento"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            ref={modal_cancelamento_ref}
            tabIndex={-1}
            className="superficie_card w-full max-w-md rounded-xl p-6 shadow-xl"
          >
            <h3 id="titulo_modal_cancelamento" className="text-lg font-bold">
              Confirmar cancelamento
            </h3>
            <p className="texto_suave mt-2 text-sm">
              Deseja cancelar a reserva de{' '}
              <strong>{agendamento_para_cancelar.ativo?.nome ?? 'equipamento'}</strong> em{' '}
              <strong>{formatar_data_hora_ptbr(agendamento_para_cancelar.data_inicio)}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                data-testid="btn_fechar_modal_cancelamento"
                onClick={() => set_agendamento_para_cancelar(null)}
                className="superficie_card rounded-md px-4 py-2 text-sm font-semibold"
              >
                Voltar
              </button>
              <button
                type="button"
                data-testid="btn_confirmar_cancelamento"
                disabled={salvando}
                onClick={() => void confirmar_cancelamento()}
                className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {salvando ? 'Cancelando...' : 'Confirmar cancelamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {agendamento_desfazer && (
        <div
          role="status"
          data-testid="toast_desfazer_cancelamento"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          <span>
            Agendamento de <strong>{agendamento_desfazer.ativo?.nome ?? 'equipamento'}</strong>{' '}
            cancelado.
          </span>
          <button
            type="button"
            data-testid="btn_desfazer_cancelamento"
            onClick={() => void desfazer_cancelamento()}
            className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-bold text-slate-900 hover:bg-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desfazer</span>
          </button>
        </div>
      )}
    </section>
  );
}
