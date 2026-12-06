import { cliente_supabase } from '../lib/supabase';
import { traduzir_erro_agendamento } from '../lib/validacoes_agendamentos';
import type { AgendamentoDetalhado, Ativo, StatusAgendamento, StatusAtivo } from '../types/dominio';
import { FalhaServico, tratar_erro_supabase } from './erro_servico';

const COLUNAS_AGENDAMENTOS = `
  id, ativo_id, usuario_id, data_inicio, data_fim, local_uso, finalidade, status, cancelado_em, excluido_em, criado_em, atualizado_em,
  ativo:ativos(id, nome, codigo_patrimonio, categoria, status),
  usuario:perfis(id, nome, email)
`;

export const LIMITE_PAGINA_AGENDAMENTOS_PADRAO = 50;

export interface ResultadoPaginadoAgendamentos {
  itens: AgendamentoDetalhado[];
  total: number;
  pagina: number;
  limite: number;
}

export interface DadosCriarAgendamento {
  ativo_id: string;
  usuario_id: string;
  data_inicio: string;
  data_fim: string;
  local_uso: string;
  finalidade: string;
}

export async function listar_ativos_disponiveis(limite = 100): Promise<Ativo[]> {
  const limite_seguro = Math.max(1, Math.min(200, limite));
  const { data, error } = await cliente_supabase
    .from('ativos')
    .select(
      'id, nome, codigo_patrimonio, categoria, status, observacoes, excluido_em, criado_em, atualizado_em',
    )
    .eq('status', 'disponivel')
    .is('excluido_em', null)
    .order('nome', { ascending: true })
    .limit(limite_seguro);

  if (error) {
    throw tratar_erro_supabase(error, 'Não foi possível carregar os ativos disponíveis.');
  }

  return (data ?? []).map((item) => ({
    ...item,
    status: item.status as StatusAtivo,
    observacoes: item.observacoes ?? '',
  }));
}

export async function listar_agendamentos(
  pagina = 1,
  limite = LIMITE_PAGINA_AGENDAMENTOS_PADRAO,
): Promise<ResultadoPaginadoAgendamentos> {
  const pagina_segura = Math.max(1, pagina);
  const limite_seguro = Math.max(1, Math.min(200, limite));
  const inicio = (pagina_segura - 1) * limite_seguro;
  const fim = inicio + limite_seguro - 1;

  const { data, error, count } = await cliente_supabase
    .from('agendamentos')
    .select(COLUNAS_AGENDAMENTOS, { count: 'exact' })
    .is('excluido_em', null)
    .order('data_inicio', { ascending: true })
    .range(inicio, fim);

  if (error) {
    throw tratar_erro_supabase(error, 'Não foi possível carregar os agendamentos.');
  }

  const itens: AgendamentoDetalhado[] = (data ?? []).map((item) => ({
    ...item,
    status: item.status as StatusAgendamento,
    ativo: item.ativo
      ? {
          ...item.ativo,
          status: item.ativo.status as StatusAtivo,
        }
      : null,
    usuario: item.usuario ?? null,
  }));

  return {
    itens,
    total: count ?? itens.length,
    pagina: pagina_segura,
    limite: limite_seguro,
  };
}

export async function criar_agendamento_registro(dados: DadosCriarAgendamento): Promise<void> {
  const { error } = await cliente_supabase.from('agendamentos').insert({
    ...dados,
    status: 'ativo',
  });

  if (error) {
    throw tratar_erro_supabase(error, 'Erro ao realizar agendamento.', traduzir_erro_agendamento);
  }
}

export async function cancelar_agendamento(
  id: string,
  atualizado_em_esperado?: string,
): Promise<void> {
  let consulta = cliente_supabase
    .from('agendamentos')
    .update({
      status: 'cancelado',
      cancelado_em: new Date().toISOString(),
    })
    .eq('id', id);

  if (atualizado_em_esperado) {
    consulta = consulta.eq('atualizado_em', atualizado_em_esperado);
  }

  const { data, error } = await consulta.select('id');

  if (error) {
    throw tratar_erro_supabase(
      error,
      'Não foi possível cancelar o agendamento.',
      traduzir_erro_agendamento,
    );
  }

  if (atualizado_em_esperado && (!data || data.length === 0)) {
    throw new FalhaServico({
      mensagem:
        'Este agendamento foi alterado por outro usuário. Recarregue a lista antes de cancelar.',
      conflito_versao: true,
    });
  }
}

export async function reativar_agendamento(id: string): Promise<void> {
  const { error } = await cliente_supabase
    .from('agendamentos')
    .update({
      status: 'ativo',
      cancelado_em: null,
    })
    .eq('id', id);

  if (error) {
    throw tratar_erro_supabase(
      error,
      'Não foi possível desfazer o cancelamento.',
      traduzir_erro_agendamento,
    );
  }
}
