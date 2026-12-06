import type { AgendamentoDetalhado } from '../types/dominio';
import { ROTULOS_STATUS_AGENDAMENTO, formatar_data_hora_ptbr } from './validacoes_agendamentos';

export type PeriodoRelatorio = 'diario' | 'semanal' | 'mensal';

export interface JanelaPeriodo {
  inicio: Date;
  fim: Date;
  rotulo: string;
}

export interface ItemRankingAtivo {
  ativo_id: string;
  nome: string;
  codigo_patrimonio: string;
  categoria: string;
  total_agendamentos: number;
  ativos: number;
  cancelados: number;
}

export interface ItemAgendamentoUsuario {
  usuario_id: string;
  nome: string;
  total_agendamentos: number;
  ativos: number;
  cancelados: number;
}

export interface ResumoRelatorio {
  janela: JanelaPeriodo;
  total_agendamentos: number;
  total_ativos: number;
  total_cancelados: number;
  taxa_cancelamento_percentual: number;
  ranking_ativos: ItemRankingAtivo[];
  agendamentos_por_usuario: ItemAgendamentoUsuario[];
  registros_filtrados: AgendamentoDetalhado[];
}

export function obter_data_local_iso(data: Date = new Date()): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function parsear_data_referencia(data_referencia: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data_referencia.trim());
  if (!match) {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 0, 0, 0, 0);
  }
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const data = new Date(ano, mes - 1, dia, 0, 0, 0, 0);
  if (
    Number.isNaN(data.getTime()) ||
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 0, 0, 0, 0);
  }
  return data;
}

function formatar_data_curta_ptbr(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(data);
}

export function calcular_janela_periodo(
  periodo: PeriodoRelatorio,
  data_referencia: string,
): JanelaPeriodo {
  const base = parsear_data_referencia(data_referencia);

  if (periodo === 'diario') {
    const inicio = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, 0, 0, 0);
    const fim = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 23, 59, 59, 999);
    return {
      inicio,
      fim,
      rotulo: formatar_data_curta_ptbr(inicio),
    };
  }

  if (periodo === 'semanal') {
    const deslocamento_segunda = (base.getDay() + 6) % 7;
    const inicio = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() - deslocamento_segunda,
      0,
      0,
      0,
      0,
    );
    const fim = new Date(
      inicio.getFullYear(),
      inicio.getMonth(),
      inicio.getDate() + 6,
      23,
      59,
      59,
      999,
    );
    return {
      inicio,
      fim,
      rotulo: `${formatar_data_curta_ptbr(inicio)} a ${formatar_data_curta_ptbr(fim)}`,
    };
  }

  const inicio = new Date(base.getFullYear(), base.getMonth(), 1, 0, 0, 0, 0);
  const fim = new Date(base.getFullYear(), base.getMonth() + 1, 0, 23, 59, 59, 999);
  return {
    inicio,
    fim,
    rotulo: `${formatar_data_curta_ptbr(inicio)} a ${formatar_data_curta_ptbr(fim)}`,
  };
}

export function filtrar_agendamentos_por_periodo(
  agendamentos: AgendamentoDetalhado[],
  janela: JanelaPeriodo,
): AgendamentoDetalhado[] {
  const t_janela_inicio = janela.inicio.getTime();
  const t_janela_fim = janela.fim.getTime();

  return agendamentos.filter((item) => {
    if (item.excluido_em !== null) {
      return false;
    }
    const t_inicio = new Date(item.data_inicio).getTime();
    const t_fim = new Date(item.data_fim).getTime();
    if (Number.isNaN(t_inicio) || Number.isNaN(t_fim)) {
      return false;
    }
    return t_inicio <= t_janela_fim && t_fim >= t_janela_inicio;
  });
}

export function agregar_metricas_relatorio(
  agendamentos: AgendamentoDetalhado[],
  periodo: PeriodoRelatorio,
  data_referencia: string,
): ResumoRelatorio {
  const janela = calcular_janela_periodo(periodo, data_referencia);
  const registros_filtrados = filtrar_agendamentos_por_periodo(agendamentos, janela);

  const total_agendamentos = registros_filtrados.length;
  let total_ativos = 0;
  let total_cancelados = 0;

  const mapa_ativos = new Map<string, ItemRankingAtivo>();
  const mapa_usuarios = new Map<string, ItemAgendamentoUsuario>();

  for (const item of registros_filtrados) {
    const eh_cancelado = item.status === 'cancelado';
    if (eh_cancelado) {
      total_cancelados += 1;
    } else {
      total_ativos += 1;
    }

    const ativo_atual = mapa_ativos.get(item.ativo_id) ?? {
      ativo_id: item.ativo_id,
      nome: item.ativo?.nome ?? 'Equipamento não identificado',
      codigo_patrimonio: item.ativo?.codigo_patrimonio ?? '-',
      categoria: item.ativo?.categoria ?? '-',
      total_agendamentos: 0,
      ativos: 0,
      cancelados: 0,
    };
    ativo_atual.total_agendamentos += 1;
    if (eh_cancelado) {
      ativo_atual.cancelados += 1;
    } else {
      ativo_atual.ativos += 1;
    }
    mapa_ativos.set(item.ativo_id, ativo_atual);

    const usuario_atual = mapa_usuarios.get(item.usuario_id) ?? {
      usuario_id: item.usuario_id,
      nome: item.usuario?.nome ?? `Usuário (${item.usuario_id.slice(0, 8)})`,
      total_agendamentos: 0,
      ativos: 0,
      cancelados: 0,
    };
    usuario_atual.total_agendamentos += 1;
    if (eh_cancelado) {
      usuario_atual.cancelados += 1;
    } else {
      usuario_atual.ativos += 1;
    }
    mapa_usuarios.set(item.usuario_id, usuario_atual);
  }

  const taxa_cancelamento_percentual =
    total_agendamentos === 0
      ? 0
      : Number(((total_cancelados / total_agendamentos) * 100).toFixed(1));

  const ranking_ativos = Array.from(mapa_ativos.values()).sort((a, b) => {
    if (b.total_agendamentos !== a.total_agendamentos) {
      return b.total_agendamentos - a.total_agendamentos;
    }
    if (b.ativos !== a.ativos) {
      return b.ativos - a.ativos;
    }
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });

  const agendamentos_por_usuario = Array.from(mapa_usuarios.values()).sort((a, b) => {
    if (b.total_agendamentos !== a.total_agendamentos) {
      return b.total_agendamentos - a.total_agendamentos;
    }
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });

  return {
    janela,
    total_agendamentos,
    total_ativos,
    total_cancelados,
    taxa_cancelamento_percentual,
    ranking_ativos,
    agendamentos_por_usuario,
    registros_filtrados,
  };
}

/**
 * Sanitiza célula contra CSV Injection (OWASP) escapando valores iniciados
 * por =, +, -, @, \t ou \r com apóstrofo inicial e aspas duplas RFC 4180.
 */
export function sanitizar_celula_csv(valor: string | number | null | undefined): string {
  const bruto = valor == null ? '' : String(valor);
  const protegido = /^[=+\-@\t\r]/.test(bruto) ? `'${bruto}` : bruto;
  return `"${protegido.replace(/"/g, '""')}"`;
}

export function gerar_csv_relatorio(registros: AgendamentoDetalhado[]): string {
  const cabecalhos = [
    'Equipamento',
    'Patrimônio',
    'Categoria',
    'Usuário',
    'Local de Uso',
    'Finalidade',
    'Início',
    'Término',
    'Status',
  ];

  const linhas = [
    cabecalhos.map((col) => sanitizar_celula_csv(col)).join(','),
    ...registros.map((item) =>
      [
        item.ativo?.nome ?? 'Equipamento não identificado',
        item.ativo?.codigo_patrimonio ?? '-',
        item.ativo?.categoria ?? '-',
        item.usuario?.nome ?? `Usuário (${item.usuario_id.slice(0, 8)})`,
        item.local_uso,
        item.finalidade,
        formatar_data_hora_ptbr(item.data_inicio),
        formatar_data_hora_ptbr(item.data_fim),
        ROTULOS_STATUS_AGENDAMENTO[item.status] ?? item.status,
      ]
        .map((celula) => sanitizar_celula_csv(celula))
        .join(','),
    ),
  ];

  return `\uFEFF${linhas.join('\r\n')}`;
}
