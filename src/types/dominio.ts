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
}
