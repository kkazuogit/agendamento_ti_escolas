import { z } from 'zod';
import type { Ativo, StatusAtivo } from '../types/dominio';

export const STATUS_ATIVOS: StatusAtivo[] = ['disponivel', 'manutencao', 'inativo'];

export const ROTULOS_STATUS_ATIVO: Record<StatusAtivo, string> = {
  disponivel: 'Disponível',
  manutencao: 'Manutenção',
  inativo: 'Inativo',
};

export const esquema_ativo = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'Informe o nome do ativo.')
    .max(120, 'O nome deve ter no máximo 120 caracteres.'),
  codigo_patrimonio: z
    .string()
    .trim()
    .min(2, 'Informe o código de patrimônio.')
    .max(50, 'O código de patrimônio deve ter no máximo 50 caracteres.'),
  categoria: z
    .string()
    .trim()
    .min(2, 'Informe a categoria.')
    .max(60, 'A categoria deve ter no máximo 60 caracteres.'),
  status: z.enum(['disponivel', 'manutencao', 'inativo'], {
    errorMap: () => ({ message: 'Selecione um status válido.' }),
  }),
  observacoes: z
    .string()
    .trim()
    .max(500, 'As observações devem ter no máximo 500 caracteres.')
    .optional()
    .default(''),
});

export type DadosFormularioAtivo = z.infer<typeof esquema_ativo>;

export function filtrar_ativos(
  lista: Ativo[],
  busca: string,
  categoria: string,
  status: string,
): Ativo[] {
  const termo = busca.trim().toLowerCase();
  return lista.filter((ativo) => {
    if (ativo.excluido_em !== null) {
      return false;
    }
    if (categoria && categoria !== 'todas' && ativo.categoria !== categoria) {
      return false;
    }
    if (status && status !== 'todos' && ativo.status !== status) {
      return false;
    }
    if (termo) {
      const corresponde =
        ativo.nome.toLowerCase().includes(termo) ||
        ativo.codigo_patrimonio.toLowerCase().includes(termo) ||
        ativo.categoria.toLowerCase().includes(termo);
      if (!corresponde) {
        return false;
      }
    }
    return true;
  });
}

export function extrair_categorias_unicas(lista: Ativo[]): string[] {
  const conjunto = new Set<string>();
  for (const ativo of lista) {
    if (ativo.excluido_em === null && ativo.categoria.trim()) {
      conjunto.add(ativo.categoria.trim());
    }
  }
  return Array.from(conjunto).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
