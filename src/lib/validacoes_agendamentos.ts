import { z } from 'zod';
import type { AgendamentoDetalhado, StatusAgendamento } from '../types/dominio';

export const ROTULOS_STATUS_AGENDAMENTO: Record<StatusAgendamento, string> = {
  ativo: 'Ativo',
  cancelado: 'Cancelado',
};

export function criar_esquema_agendamento(referencia_agora?: Date) {
  return z
    .object({
      ativo_id: z.string().trim().min(1, 'Selecione um ativo disponível.'),
      data_inicio: z.string().trim().min(1, 'Informe a data e hora de início.'),
      data_fim: z.string().trim().min(1, 'Informe a data e hora de término.'),
      local_uso: z
        .string()
        .trim()
        .min(2, 'Informe o local de uso.')
        .max(120, 'O local de uso deve ter no máximo 120 caracteres.'),
      finalidade: z
        .string()
        .trim()
        .min(3, 'Informe a finalidade do agendamento.')
        .max(300, 'A finalidade deve ter no máximo 300 caracteres.'),
    })
    .superRefine((dados, ctx) => {
      const inicio = new Date(dados.data_inicio);
      const fim = new Date(dados.data_fim);

      if (Number.isNaN(inicio.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['data_inicio'],
          message: 'Data e hora de início inválidas.',
        });
        return;
      }

      const agora = referencia_agora ?? new Date();
      const inicio_minuto_atual = Math.floor(agora.getTime() / 60_000) * 60_000;
      if (inicio.getTime() < inicio_minuto_atual) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['data_inicio'],
          message: 'Não é permitido agendar em data ou horário no passado.',
        });
      }

      if (Number.isNaN(fim.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['data_fim'],
          message: 'Data e hora de término inválidas.',
        });
        return;
      }

      if (fim.getTime() <= inicio.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['data_fim'],
          message: 'A data de término deve ser posterior à data de início.',
        });
      }
    });
}

export const esquema_agendamento = criar_esquema_agendamento();

export interface IntervaloAgendamentoExistente {
  id?: string;
  ativo_id: string;
  data_inicio: string;
  data_fim: string;
  status: StatusAgendamento;
  excluido_em?: string | null;
}

/**
 * Verifica sobreposição estrita de horários para o mesmo ativo.
 * Intervalos encostados (ex: 08:00-09:00 e 09:00-10:00) são permitidos.
 */
export function verificar_sobreposicao_horarios(
  ativo_id: string,
  novo_inicio: string | Date,
  novo_fim: string | Date,
  existentes: IntervaloAgendamentoExistente[],
  ignorar_id?: string,
): boolean {
  const t_inicio = new Date(novo_inicio).getTime();
  const t_fim = new Date(novo_fim).getTime();

  if (Number.isNaN(t_inicio) || Number.isNaN(t_fim) || t_fim <= t_inicio) {
    return false;
  }

  return existentes.some((item) => {
    if (item.ativo_id !== ativo_id) return false;
    if (ignorar_id && item.id === ignorar_id) return false;
    if (item.status !== 'ativo' || item.excluido_em != null) return false;

    const ex_inicio = new Date(item.data_inicio).getTime();
    const ex_fim = new Date(item.data_fim).getTime();
    if (Number.isNaN(ex_inicio) || Number.isNaN(ex_fim)) return false;

    return t_inicio < ex_fim && t_fim > ex_inicio;
  });
}

export function formatar_data_hora_ptbr(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data);
}

export function traduzir_erro_agendamento(mensagem?: string): string {
  if (!mensagem) {
    return 'Não foi possível concluir a operação no agendamento.';
  }
  const texto = mensagem.toLowerCase();
  if (texto.includes('conflito de horário') || texto.includes('já está agendado')) {
    return 'Conflito de horário: este equipamento já está reservado no intervalo selecionado.';
  }
  if (
    texto.includes('indisponível') ||
    texto.includes('manutenção') ||
    texto.includes('excluído')
  ) {
    return 'Este equipamento não está disponível para agendamento no momento.';
  }
  if (texto.includes('posterior à data de início')) {
    return 'A data de término deve ser posterior à data de início.';
  }
  if (texto.includes('row-level security') || texto.includes('permission denied')) {
    return 'Você não tem permissão para alterar este agendamento.';
  }
  return 'Erro ao processar o agendamento. Verifique os dados e tente novamente.';
}

export function filtrar_agendamentos(
  lista: AgendamentoDetalhado[],
  escopo: 'meus' | 'todos',
  usuario_id_atual: string,
  filtro_status: 'todos' | StatusAgendamento,
  busca: string,
  filtro_data: string,
): AgendamentoDetalhado[] {
  const termo = busca.trim().toLowerCase();

  return lista.filter((item) => {
    if (item.excluido_em !== null) {
      return false;
    }
    if (escopo === 'meus' && item.usuario_id !== usuario_id_atual) {
      return false;
    }
    if (filtro_status !== 'todos' && item.status !== filtro_status) {
      return false;
    }
    if (filtro_data) {
      const data_local = new Date(item.data_inicio);
      if (!Number.isNaN(data_local.getTime())) {
        const ano = data_local.getFullYear();
        const mes = String(data_local.getMonth() + 1).padStart(2, '0');
        const dia = String(data_local.getDate()).padStart(2, '0');
        const chave_data = `${ano}-${mes}-${dia}`;
        if (chave_data !== filtro_data) {
          return false;
        }
      }
    }
    if (termo) {
      const nome_ativo = item.ativo?.nome?.toLowerCase() ?? '';
      const codigo_ativo = item.ativo?.codigo_patrimonio?.toLowerCase() ?? '';
      const nome_usuario = item.usuario?.nome?.toLowerCase() ?? '';
      const data_formatada = formatar_data_hora_ptbr(item.data_inicio).toLowerCase();
      const corresponde =
        nome_ativo.includes(termo) ||
        codigo_ativo.includes(termo) ||
        nome_usuario.includes(termo) ||
        item.local_uso.toLowerCase().includes(termo) ||
        item.finalidade.toLowerCase().includes(termo) ||
        data_formatada.includes(termo);
      if (!corresponde) {
        return false;
      }
    }
    return true;
  });
}
