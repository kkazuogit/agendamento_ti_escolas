import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useModalAcessivel } from '../lib/modal_acessivel';
import { extrair_erros_zod } from '../lib/validacoes_auth';
import {
  ROTULOS_STATUS_ATIVO,
  STATUS_ATIVOS,
  esquema_ativo,
  extrair_categorias_unicas,
  filtrar_ativos,
} from '../lib/validacoes_ativos';
import {
  LIMITE_PAGINA_ATIVOS_PADRAO,
  atualizar_ativo,
  criar_ativo,
  excluir_ativo_logico,
  listar_ativos,
  restaurar_ativo_logico,
} from '../services/ativos_servico';
import { FalhaServico } from '../services/erro_servico';
import type { Ativo, DadosPerfil, StatusAtivo } from '../types/dominio';
import { DicaInfo } from './DicaInfo';

interface ModuloAtivosProps {
  perfil: DadosPerfil;
  ao_voltar: () => void;
}

export function ModuloAtivos({ perfil, ao_voltar }: ModuloAtivosProps) {
  const eh_admin = perfil.perfil === 'admin';
  const [ativos, set_ativos] = useState<Ativo[]>([]);
  const [carregando, set_carregando] = useState(true);
  const [salvando, set_salvando] = useState(false);
  const [erro_geral, set_erro_geral] = useState('');
  const [mensagem_sucesso, set_mensagem_sucesso] = useState('');

  const [busca, set_busca] = useState('');
  const [filtro_categoria, set_filtro_categoria] = useState('todas');
  const [filtro_status, set_filtro_status] = useState('todos');

  const [formulario_aberto, set_formulario_aberto] = useState(false);
  const [ativo_em_edicao, set_ativo_em_edicao] = useState<Ativo | null>(null);
  const [nome, set_nome] = useState('');
  const [codigo_patrimonio, set_codigo_patrimonio] = useState('');
  const [categoria, set_categoria] = useState('');
  const [status, set_status] = useState<StatusAtivo>('disponivel');
  const [observacoes, set_observacoes] = useState('');
  const [erros_form, set_erros_form] = useState<Record<string, string>>({});

  const [ativo_para_excluir, set_ativo_para_excluir] = useState<Ativo | null>(null);
  const [ativo_desfazer, set_ativo_desfazer] = useState<Ativo | null>(null);
  const [pagina, set_pagina] = useState(1);
  const [total_ativos, set_total_ativos] = useState(0);
  const timer_desfazer_ref = useRef<number | null>(null);
  const modal_exclusao_ref = useRef<HTMLDivElement | null>(null);

  useModalAcessivel({
    aberto: Boolean(ativo_para_excluir),
    ao_fechar: () => set_ativo_para_excluir(null),
    container_ref: modal_exclusao_ref,
  });

  const carregar_ativos = useCallback(async () => {
    set_carregando(true);
    set_erro_geral('');
    try {
      const resultado = await listar_ativos(pagina, LIMITE_PAGINA_ATIVOS_PADRAO);
      set_ativos(resultado.itens);
      set_total_ativos(resultado.total);
    } catch (erro) {
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Não foi possível carregar os ativos.',
      );
    } finally {
      set_carregando(false);
    }
  }, [pagina]);

  useEffect(() => {
    void carregar_ativos();
    return () => {
      if (timer_desfazer_ref.current !== null) {
        window.clearTimeout(timer_desfazer_ref.current);
      }
    };
  }, [carregar_ativos]);

  const categorias_disponiveis = useMemo(() => extrair_categorias_unicas(ativos), [ativos]);

  const ativos_filtrados = useMemo(
    () => filtrar_ativos(ativos, busca, filtro_categoria, filtro_status),
    [ativos, busca, filtro_categoria, filtro_status],
  );

  function limpar_formulario() {
    set_ativo_em_edicao(null);
    set_nome('');
    set_codigo_patrimonio('');
    set_categoria('');
    set_status('disponivel');
    set_observacoes('');
    set_erros_form({});
  }

  function abrir_novo_ativo() {
    limpar_formulario();
    set_erro_geral('');
    set_mensagem_sucesso('');
    set_formulario_aberto(true);
  }

  function abrir_edicao(ativo: Ativo) {
    set_ativo_em_edicao(ativo);
    set_nome(ativo.nome);
    set_codigo_patrimonio(ativo.codigo_patrimonio);
    set_categoria(ativo.categoria);
    set_status(ativo.status);
    set_observacoes(ativo.observacoes || '');
    set_erros_form({});
    set_erro_geral('');
    set_mensagem_sucesso('');
    set_formulario_aberto(true);
  }

  async function salvar_ativo(evento: FormEvent) {
    evento.preventDefault();
    if (!eh_admin) return;

    set_erros_form({});
    set_erro_geral('');
    set_mensagem_sucesso('');

    const validacao = esquema_ativo.safeParse({
      nome,
      codigo_patrimonio,
      categoria,
      status,
      observacoes,
    });

    if (!validacao.success) {
      set_erros_form(extrair_erros_zod(validacao.error));
      return;
    }

    set_salvando(true);
    const payload = {
      nome: validacao.data.nome,
      codigo_patrimonio: validacao.data.codigo_patrimonio,
      categoria: validacao.data.categoria,
      status: validacao.data.status,
      observacoes: validacao.data.observacoes,
    };

    try {
      if (ativo_em_edicao) {
        await atualizar_ativo(ativo_em_edicao.id, payload, ativo_em_edicao.atualizado_em);
      } else {
        await criar_ativo(payload);
      }
    } catch (erro) {
      set_salvando(false);
      if (erro instanceof FalhaServico && erro.duplicidade) {
        set_erros_form({ codigo_patrimonio: erro.mensagem });
      } else {
        set_erro_geral(erro instanceof FalhaServico ? erro.mensagem : 'Erro ao salvar ativo.');
      }
      return;
    }

    set_salvando(false);

    set_mensagem_sucesso(
      ativo_em_edicao ? 'Ativo atualizado com sucesso.' : 'Ativo cadastrado com sucesso.',
    );
    set_formulario_aberto(false);
    limpar_formulario();
    await carregar_ativos();
  }

  async function confirmar_exclusao() {
    if (!eh_admin || !ativo_para_excluir) return;

    const alvo = ativo_para_excluir;
    set_ativo_para_excluir(null);
    set_erro_geral('');
    set_mensagem_sucesso('');

    try {
      await excluir_ativo_logico(alvo.id);
    } catch (erro) {
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Não foi possível excluir o ativo.',
      );
      return;
    }

    if (timer_desfazer_ref.current !== null) {
      window.clearTimeout(timer_desfazer_ref.current);
    }

    set_ativo_desfazer(alvo);
    timer_desfazer_ref.current = window.setTimeout(() => {
      set_ativo_desfazer(null);
      timer_desfazer_ref.current = null;
    }, 5000);

    await carregar_ativos();
  }

  async function desfazer_exclusao() {
    if (!eh_admin || !ativo_desfazer) return;

    if (timer_desfazer_ref.current !== null) {
      window.clearTimeout(timer_desfazer_ref.current);
      timer_desfazer_ref.current = null;
    }

    const alvo = ativo_desfazer;
    set_ativo_desfazer(null);

    try {
      await restaurar_ativo_logico(alvo.id);
    } catch (erro) {
      set_erro_geral(
        erro instanceof FalhaServico ? erro.mensagem : 'Não foi possível restaurar o ativo.',
      );
      return;
    }

    set_mensagem_sucesso(`Ativo "${alvo.nome}" restaurado com sucesso.`);
    await carregar_ativos();
  }

  if (!eh_admin) {
    return (
      <section data-testid="modulo_ativos_restrito" className="superficie_card rounded-xl p-6">
        <button
          type="button"
          data-testid="btn_voltar_dashboard"
          onClick={ao_voltar}
          className="superficie_card mb-4 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar ao painel</span>
        </button>
        <h2 className="text-xl font-bold">Acesso Restrito</h2>
        <p className="texto_suave mt-2 text-sm">
          Apenas administradores podem gerenciar o cadastro de ativos de TI.
        </p>
      </section>
    );
  }

  return (
    <section data-testid="modulo_ativos" className="space-y-6">
      <div className="superficie_card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="btn_voltar_dashboard"
            onClick={ao_voltar}
            aria-label="Voltar ao painel"
            className="superficie_card inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold hover:opacity-80"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar</span>
          </button>
          <div>
            <h2 className="text-xl font-bold">Cadastro de Ativos de TI</h2>
            <p className="texto_suave text-xs">
              Gerencie equipamentos disponíveis, em manutenção ou inativos.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="btn_novo_ativo"
          onClick={abrir_novo_ativo}
          className="botao_primario inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo Ativo</span>
        </button>
      </div>

      {erro_geral && (
        <div
          role="alert"
          data-testid="mensagem_erro_ativos"
          className="superficie_card rounded-md border-red-500 p-3 text-sm texto_erro"
        >
          {erro_geral}
        </div>
      )}

      {mensagem_sucesso && (
        <div
          role="status"
          data-testid="mensagem_sucesso_ativos"
          className="superficie_card rounded-md border-green-600 p-3 text-sm texto_sucesso"
        >
          {mensagem_sucesso}
        </div>
      )}

      {formulario_aberto && (
        <form
          data-testid="form_ativo"
          onSubmit={salvar_ativo}
          noValidate
          className="superficie_card space-y-4 rounded-xl p-6"
        >
          <h3 className="text-lg font-bold">{ativo_em_edicao ? 'Editar Ativo' : 'Novo Ativo'}</h3>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="ativo_nome" className="mb-1 block text-sm font-medium">
                Nome do equipamento
              </label>
              <input
                id="ativo_nome"
                data-testid="input_nome_ativo"
                type="text"
                value={nome}
                onChange={(e) => set_nome(e.target.value)}
                aria-invalid={Boolean(erros_form.nome)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="Ex: Notebook Lenovo ThinkPad"
              />
              {erros_form.nome && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros_form.nome}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1.5">
                <label htmlFor="ativo_codigo" className="block text-sm font-medium">
                  Código de patrimônio
                </label>
                <DicaInfo
                  data_testid="dica_codigo_patrimonio"
                  titulo="Regra do código de patrimônio"
                  texto="O código de patrimônio deve ser único no sistema para identificar individualmente cada equipamento."
                />
              </div>
              <input
                id="ativo_codigo"
                data-testid="input_codigo_patrimonio"
                type="text"
                value={codigo_patrimonio}
                onChange={(e) => set_codigo_patrimonio(e.target.value)}
                aria-invalid={Boolean(erros_form.codigo_patrimonio)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="Ex: PAT-TI-004"
              />
              {erros_form.codigo_patrimonio && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros_form.codigo_patrimonio}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="ativo_categoria" className="mb-1 block text-sm font-medium">
                Categoria
              </label>
              <input
                id="ativo_categoria"
                data-testid="input_categoria_ativo"
                type="text"
                value={categoria}
                onChange={(e) => set_categoria(e.target.value)}
                aria-invalid={Boolean(erros_form.categoria)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
                placeholder="Ex: Notebook, Projetor, Áudio"
              />
              {erros_form.categoria && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros_form.categoria}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1.5">
                <label htmlFor="ativo_status" className="block text-sm font-medium">
                  Status
                </label>
                <DicaInfo
                  data_testid="dica_status_ativo"
                  titulo="Impacto do status do ativo"
                  texto="Apenas ativos com status Disponível podem receber novos agendamentos. Manutenção e Inativo bloqueiam reservas."
                />
              </div>
              <select
                id="ativo_status"
                data-testid="select_status_ativo"
                value={status}
                onChange={(e) => set_status(e.target.value as StatusAtivo)}
                aria-invalid={Boolean(erros_form.status)}
                className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              >
                {STATUS_ATIVOS.map((item) => (
                  <option key={item} value={item}>
                    {ROTULOS_STATUS_ATIVO[item]}
                  </option>
                ))}
              </select>
              {erros_form.status && (
                <p role="alert" className="mt-1 text-xs texto_erro">
                  {erros_form.status}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="ativo_observacoes" className="mb-1 block text-sm font-medium">
              Observações
            </label>
            <textarea
              id="ativo_observacoes"
              data-testid="input_observacoes_ativo"
              rows={2}
              value={observacoes}
              onChange={(e) => set_observacoes(e.target.value)}
              aria-invalid={Boolean(erros_form.observacoes)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
              placeholder="Acessórios inclusos, estado de conservação ou observações técnicas"
            />
            {erros_form.observacoes && (
              <p role="alert" className="mt-1 text-xs texto_erro">
                {erros_form.observacoes}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              data-testid="btn_cancelar_edicao"
              onClick={() => {
                set_formulario_aberto(false);
                limpar_formulario();
              }}
              className="superficie_card rounded-md px-4 py-2 text-sm font-semibold hover:opacity-80"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="btn_salvar_ativo"
              disabled={salvando}
              className="botao_primario rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {salvando ? 'Salvando...' : 'Salvar Ativo'}
            </button>
          </div>
        </form>
      )}

      <div className="superficie_card space-y-4 rounded-xl p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="busca_ativos" className="mb-1 block text-xs font-medium">
              Buscar
            </label>
            <input
              id="busca_ativos"
              data-testid="input_busca_ativos"
              type="search"
              value={busca}
              onChange={(e) => set_busca(e.target.value)}
              placeholder="Nome, patrimônio ou categoria..."
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="filtro_categoria" className="mb-1 block text-xs font-medium">
              Categoria
            </label>
            <select
              id="filtro_categoria"
              data-testid="select_filtro_categoria"
              value={filtro_categoria}
              onChange={(e) => set_filtro_categoria(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            >
              <option value="todas">Todas as categorias</option>
              {categorias_disponiveis.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filtro_status" className="mb-1 block text-xs font-medium">
              Status
            </label>
            <select
              id="filtro_status"
              data-testid="select_filtro_status"
              value={filtro_status}
              onChange={(e) => set_filtro_status(e.target.value)}
              className="superficie_card w-full rounded-md px-3 py-2 text-sm"
            >
              <option value="todos">Todos os status</option>
              {STATUS_ATIVOS.map((item) => (
                <option key={item} value={item}>
                  {ROTULOS_STATUS_ATIVO[item]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {carregando ? (
          <p role="status" className="py-6 text-center text-sm texto_suave">
            Carregando ativos...
          </p>
        ) : ativos_filtrados.length === 0 ? (
          <p data-testid="mensagem_lista_vazia" className="py-6 text-center text-sm texto_suave">
            Nenhum ativo encontrado para os filtros selecionados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table data-testid="lista_ativos" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b borda_padrao">
                  <th className="py-2 pr-3 font-semibold">Patrimônio</th>
                  <th className="py-2 pr-3 font-semibold">Nome</th>
                  <th className="py-2 pr-3 font-semibold">Categoria</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Observações</th>
                  <th className="py-2 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {ativos_filtrados.map((ativo) => (
                  <tr
                    key={ativo.id}
                    data-testid={`item_ativo_${ativo.codigo_patrimonio}`}
                    className="border-b borda_padrao last:border-b-0"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs">{ativo.codigo_patrimonio}</td>
                    <td className="py-2.5 pr-3 font-medium">{ativo.nome}</td>
                    <td className="py-2.5 pr-3">{ativo.categoria}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded border borda_padrao px-2 py-0.5 text-xs font-semibold">
                        {ROTULOS_STATUS_ATIVO[ativo.status]}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-xs texto_suave">{ativo.observacoes || '—'}</td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          data-testid={`btn_editar_ativo_${ativo.codigo_patrimonio}`}
                          aria-label={`Editar ${ativo.nome}`}
                          onClick={() => abrir_edicao(ativo)}
                          className="superficie_card inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold hover:opacity-80"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`btn_excluir_ativo_${ativo.codigo_patrimonio}`}
                          aria-label={`Excluir ${ativo.nome}`}
                          onClick={() => set_ativo_para_excluir(ativo)}
                          className="superficie_card inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold texto_erro hover:opacity-80"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total_ativos > LIMITE_PAGINA_ATIVOS_PADRAO && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className="texto_suave">
              Página {pagina} de {Math.ceil(total_ativos / LIMITE_PAGINA_ATIVOS_PADRAO)} (
              {total_ativos} ativos)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="btn_pagina_anterior_ativos"
                disabled={pagina <= 1}
                onClick={() => set_pagina((p) => Math.max(1, p - 1))}
                className="superficie_card rounded px-3 py-1 font-semibold disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                data-testid="btn_proxima_pagina_ativos"
                disabled={pagina >= Math.ceil(total_ativos / LIMITE_PAGINA_ATIVOS_PADRAO)}
                onClick={() => set_pagina((p) => p + 1)}
                className="superficie_card rounded px-3 py-1 font-semibold disabled:opacity-50"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {ativo_para_excluir && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo_modal_exclusao"
          data-testid="modal_confirmacao_exclusao"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            ref={modal_exclusao_ref}
            tabIndex={-1}
            className="superficie_card w-full max-w-md rounded-xl p-6 shadow-xl"
          >
            <h3 id="titulo_modal_exclusao" className="text-lg font-bold">
              Confirmar exclusão
            </h3>
            <p className="texto_suave mt-2 text-sm">
              Deseja realmente excluir o ativo <strong>{ativo_para_excluir.nome}</strong> (
              {ativo_para_excluir.codigo_patrimonio})? Você poderá desfazer esta ação por 5
              segundos.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                data-testid="btn_cancelar_exclusao"
                onClick={() => set_ativo_para_excluir(null)}
                className="superficie_card rounded-md px-4 py-2 text-sm font-semibold hover:opacity-80"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="btn_confirmar_exclusao"
                onClick={() => void confirmar_exclusao()}
                className="botao_primario rounded-md px-4 py-2 text-sm font-semibold"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {ativo_desfazer && (
        <div
          role="status"
          data-testid="toast_desfazer"
          className="superficie_card fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg p-4 shadow-xl"
        >
          <span className="text-sm">
            Ativo <strong>{ativo_desfazer.nome}</strong> excluído.
          </span>
          <button
            type="button"
            data-testid="btn_desfazer_exclusao"
            onClick={() => void desfazer_exclusao()}
            className="botao_primario inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desfazer</span>
          </button>
        </div>
      )}
    </section>
  );
}
