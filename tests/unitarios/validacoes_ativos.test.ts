import { describe, expect, it } from 'vitest';
import {
  esquema_ativo,
  extrair_categorias_unicas,
  filtrar_ativos,
} from '../../src/lib/validacoes_ativos';
import { extrair_erros_zod } from '../../src/lib/validacoes_auth';
import type { Ativo } from '../../src/types/dominio';

const ATIVOS_EXEMPLO: Ativo[] = [
  {
    id: '1',
    nome: 'Notebook Dell',
    codigo_patrimonio: 'PAT-001',
    categoria: 'Notebook',
    status: 'disponivel',
    observacoes: '',
    excluido_em: null,
    criado_em: '2026-12-01T10:00:00Z',
  },
  {
    id: '2',
    nome: 'Projetor Epson',
    codigo_patrimonio: 'PAT-002',
    categoria: 'Projetor',
    status: 'manutencao',
    observacoes: 'Lâmpada em troca',
    excluido_em: null,
    criado_em: '2026-12-01T10:00:00Z',
  },
  {
    id: '3',
    nome: 'Tablet Excluído',
    codigo_patrimonio: 'PAT-003',
    categoria: 'Tablet',
    status: 'inativo',
    observacoes: '',
    excluido_em: '2026-12-02T10:00:00Z',
    criado_em: '2026-12-01T10:00:00Z',
  },
];

describe('Validações e Filtros de Ativos', () => {
  it('aceita ativo válido no esquema Zod', () => {
    const resultado = esquema_ativo.safeParse({
      nome: 'Notebook Acer',
      codigo_patrimonio: 'PAT-TI-010',
      categoria: 'Notebook',
      status: 'disponivel',
      observacoes: 'Com fonte original',
    });
    expect(resultado.success).toBe(true);
  });

  it('rejeita campos obrigatórios vazios e status inválido', () => {
    const resultado = esquema_ativo.safeParse({
      nome: '',
      codigo_patrimonio: 'A',
      categoria: '',
      status: 'quebrado',
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const erros = extrair_erros_zod(resultado.error);
      expect(erros.nome).toBe('Informe o nome do ativo.');
      expect(erros.codigo_patrimonio).toBe('Informe o código de patrimônio.');
      expect(erros.categoria).toBe('Informe a categoria.');
      expect(erros.status).toBe('Selecione um status válido.');
    }
  });

  it('filtra ativos ignorando registros com soft-delete', () => {
    expect(filtrar_ativos(ATIVOS_EXEMPLO, '', 'todas', 'todos')).toHaveLength(2);
    expect(filtrar_ativos(ATIVOS_EXEMPLO, 'epson', 'todas', 'todos')).toHaveLength(1);
    expect(filtrar_ativos(ATIVOS_EXEMPLO, '', 'Notebook', 'todos')).toHaveLength(1);
    expect(filtrar_ativos(ATIVOS_EXEMPLO, '', 'todas', 'manutencao')).toHaveLength(1);
  });

  it('extrai categorias únicas apenas de ativos não excluídos', () => {
    expect(extrair_categorias_unicas(ATIVOS_EXEMPLO)).toEqual([
      'Notebook',
      'Projetor',
    ]);
  });
});
