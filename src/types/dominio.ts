export type PerfilUsuario = 'admin' | 'usuario';

export interface DadosPerfil {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
}

export type ModuloSistema = 'inicio' | 'ativos' | 'agendamentos' | 'relatorios';
