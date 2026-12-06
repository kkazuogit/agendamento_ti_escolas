import { cliente_supabase } from '../lib/supabase';
import type { Ativo, StatusAtivo } from '../types/dominio';
import { FalhaServico, tratar_erro_supabase } from './erro_servico';

const COLUNAS_ATIVOS =
  'id, nome, codigo_patrimonio, categoria, status, observacoes, excluido_em, criado_em, atualizado_em';

export const LIMITE_PAGINA_ATIVOS_PADRAO = 50;

export interface ResultadoPaginadoAtivos {
  itens: Ativo[];
  total: number;
  pagina: number;
  limite: number;
}

export interface DadosSalvarAtivo {
  nome: string;
  codigo_patrimonio: string;
  categoria: string;
  status: StatusAtivo;
  observacoes: string;
}

export async function listar_ativos(
  pagina = 1,
  limite = LIMITE_PAGINA_ATIVOS_PADRAO,
): Promise<ResultadoPaginadoAtivos> {
  const pagina_segura = Math.max(1, pagina);
  const limite_seguro = Math.max(1, Math.min(200, limite));
  const inicio = (pagina_segura - 1) * limite_seguro;
  const fim = inicio + limite_seguro - 1;

  const { data, error, count } = await cliente_supabase
    .from('ativos')
    .select(COLUNAS_ATIVOS, { count: 'exact' })
    .is('excluido_em', null)
    .order('criado_em', { ascending: false })
    .range(inicio, fim);

  if (error) {
    throw tratar_erro_supabase(error, 'Não foi possível carregar os ativos.');
  }

  return {
    itens: (data ?? []).map((item) => ({
      ...item,
      status: item.status as StatusAtivo,
      observacoes: item.observacoes ?? '',
    })),
    total: count ?? data?.length ?? 0,
    pagina: pagina_segura,
    limite: limite_seguro,
  };
}

export async function criar_ativo(payload: DadosSalvarAtivo): Promise<void> {
  const { error } = await cliente_supabase.from('ativos').insert(payload);
  if (error) {
    if (error.code === '23505') {
      throw new FalhaServico({
        mensagem: 'Já existe um ativo cadastrado com este código de patrimônio.',
        codigo: error.code,
        duplicidade: true,
      });
    }
    throw tratar_erro_supabase(error, 'Erro ao cadastrar ativo.');
  }
}

export async function atualizar_ativo(
  id: string,
  payload: DadosSalvarAtivo,
  atualizado_em_esperado?: string,
): Promise<void> {
  let consulta = cliente_supabase.from('ativos').update(payload).eq('id', id);

  if (atualizado_em_esperado) {
    consulta = consulta.eq('atualizado_em', atualizado_em_esperado);
  }

  const { data, error } = await consulta.select('id');

  if (error) {
    if (error.code === '23505') {
      throw new FalhaServico({
        mensagem: 'Já existe um ativo cadastrado com este código de patrimônio.',
        codigo: error.code,
        duplicidade: true,
      });
    }
    throw tratar_erro_supabase(error, 'Erro ao atualizar ativo.');
  }

  if (atualizado_em_esperado && (!data || data.length === 0)) {
    throw new FalhaServico({
      mensagem:
        'Este ativo foi alterado por outro usuário. Recarregue a lista antes de salvar novamente.',
      conflito_versao: true,
    });
  }
}

export async function excluir_ativo_logico(id: string): Promise<void> {
  const { error } = await cliente_supabase
    .from('ativos')
    .update({ excluido_em: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    throw tratar_erro_supabase(error, 'Não foi possível excluir o ativo.');
  }
}

export async function restaurar_ativo_logico(id: string): Promise<void> {
  const { error } = await cliente_supabase
    .from('ativos')
    .update({ excluido_em: null })
    .eq('id', id);

  if (error) {
    throw tratar_erro_supabase(error, 'Não foi possível restaurar o ativo.');
  }
}
