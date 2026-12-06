import type { ModuloSistema } from '../types/dominio';

const HASH_POR_MODULO: Record<ModuloSistema, string> = {
  inicio: '#/',
  ativos: '#/ativos',
  agendamentos: '#/agendamentos',
  relatorios: '#/relatorios',
};

export function obter_hash_do_modulo(modulo: ModuloSistema): string {
  return HASH_POR_MODULO[modulo] ?? '#/';
}

export function obter_modulo_do_hash(hash: string, eh_admin: boolean): ModuloSistema {
  const caminho_normalizado = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

  if (caminho_normalizado === '/ativos') {
    return eh_admin ? 'ativos' : 'inicio';
  }
  if (caminho_normalizado === '/agendamentos') {
    return 'agendamentos';
  }
  if (caminho_normalizado === '/relatorios') {
    return 'relatorios';
  }
  return 'inicio';
}
