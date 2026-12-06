export type PerfilUsuario = 'admin' | 'usuario';

export interface DadosPerfil {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
}

export type ModuloSistema = 'inicio' | 'ativos' | 'agendamentos' | 'relatorios';

export type StatusAtivo = 'disponivel' | 'manutencao' | 'inativo';

export interface Ativo {
  id: string;
  nome: string;
  codigo_patrimonio: string;
  categoria: string;
  status: StatusAtivo;
  observacoes: string;
  excluido_em: string | null;
  criado_em: string;
  atualizado_em?: string;
}

export type StatusAgendamento = 'ativo' | 'cancelado';

export interface Agendamento {
  id: string;
  ativo_id: string;
  usuario_id: string;
  data_inicio: string;
  data_fim: string;
  local_uso: string;
  finalidade: string;
  status: StatusAgendamento;
  cancelado_em: string | null;
  excluido_em: string | null;
  criado_em: string;
  atualizado_em?: string;
}

export interface AgendamentoDetalhado extends Agendamento {
  ativo?: Pick<Ativo, 'id' | 'nome' | 'codigo_patrimonio' | 'categoria' | 'status'> | null;
  usuario?: Pick<DadosPerfil, 'id' | 'nome' | 'email'> | null;
}
