import { describe, expect, it } from 'vitest';
import {
  agregar_metricas_relatorio,
  calcular_janela_periodo,
  gerar_csv_relatorio,
  sanitizar_celula_csv,
} from '../../src/lib/relatorios';
import type { AgendamentoDetalhado } from '../../src/types/dominio';

function criar_agendamento_mock(
  parcial: Partial<AgendamentoDetalhado> = {},
): AgendamentoDetalhado {
  return {
    id: 'ag-1',
    ativo_id: 'ativo-1',
    usuario_id: 'user-1',
    data_inicio: '2026-12-09T10:00:00',
    data_fim: '2026-12-09T11:00:00',
    local_uso: 'Sala 101',
    finalidade: 'Aula de programação',
    status: 'ativo',
    cancelado_em: null,
    excluido_em: null,
    criado_em: '2026-12-01T08:00:00',
    ativo: {
      id: 'ativo-1',
      nome: 'Notebook Dell Latitude',
      codigo_patrimonio: 'PAT-001',
      categoria: 'Notebook',
      status: 'disponivel',
    },
    usuario: {
      id: 'user-1',
      nome: 'Professor João',
      email: 'professor@escola.local',
    },
    ...parcial,
  };
}

describe('Relatórios — Janelas de Período', () => {
  it('calcula janela diária corretamente do início ao fim do dia', () => {
    const janela = calcular_janela_periodo('diario', '2026-12-09');
    expect(janela.inicio.getFullYear()).toBe(2026);
    expect(janela.inicio.getMonth()).toBe(11);
    expect(janela.inicio.getDate()).toBe(9);
    expect(janela.inicio.getHours()).toBe(0);
    expect(janela.fim.getDate()).toBe(9);
    expect(janela.fim.getHours()).toBe(23);
    expect(janela.fim.getMinutes()).toBe(59);
  });

  it('calcula janela semanal de segunda a domingo para a data de referência', () => {
    // 2026-12-09 é quarta-feira -> segunda 2026-12-07 até domingo 2026-12-13
    const janela = calcular_janela_periodo('semanal', '2026-12-09');
    expect(janela.inicio.getFullYear()).toBe(2026);
    expect(janela.inicio.getMonth()).toBe(11);
    expect(janela.inicio.getDate()).toBe(7);
    expect(janela.fim.getDate()).toBe(13);
    expect(janela.fim.getHours()).toBe(23);
  });

  it('calcula janela mensal do primeiro ao último dia do mês (incluindo ano bissexto)', () => {
    const janela_fev = calcular_janela_periodo('mensal', '2024-02-15');
    expect(janela_fev.inicio.getDate()).toBe(1);
    expect(janela_fev.fim.getDate()).toBe(29);
    expect(janela_fev.fim.getMonth()).toBe(1);
  });
});

describe('Relatórios — Agregação de Métricas', () => {
  it('retorna zeros e taxa 0% (sem NaN) quando não há agendamentos no período', () => {
    const resumo = agregar_metricas_relatorio([], 'diario', '2026-12-09');
    expect(resumo.total_agendamentos).toBe(0);
    expect(resumo.total_ativos).toBe(0);
    expect(resumo.total_cancelados).toBe(0);
    expect(resumo.taxa_cancelamento_percentual).toBe(0);
    expect(Number.isNaN(resumo.taxa_cancelamento_percentual)).toBe(false);
    expect(resumo.ranking_ativos).toEqual([]);
    expect(resumo.agendamentos_por_usuario).toEqual([]);
  });

  it('agrega ranking de ativos, contagem por usuário e taxa de cancelamento ignorando excluídos', () => {
    const lista: AgendamentoDetalhado[] = [
      criar_agendamento_mock({
        id: '1',
        ativo_id: 'a1',
        usuario_id: 'u1',
        status: 'ativo',
        data_inicio: '2026-12-09T08:00:00',
        data_fim: '2026-12-09T09:00:00',
        ativo: {
          id: 'a1',
          nome: 'Notebook Dell',
          codigo_patrimonio: 'PAT-001',
          categoria: 'Notebook',
          status: 'disponivel',
        },
        usuario: { id: 'u1', nome: 'Professor João', email: 'joao@escola.local' },
      }),
      criar_agendamento_mock({
        id: '2',
        ativo_id: 'a1',
        usuario_id: 'u2',
        status: 'cancelado',
        data_inicio: '2026-12-09T10:00:00',
        data_fim: '2026-12-09T11:00:00',
        ativo: {
          id: 'a1',
          nome: 'Notebook Dell',
          codigo_patrimonio: 'PAT-001',
          categoria: 'Notebook',
          status: 'disponivel',
        },
        usuario: { id: 'u2', nome: 'Administrador TI', email: 'admin@escola.local' },
      }),
      criar_agendamento_mock({
        id: '3',
        ativo_id: 'a2',
        usuario_id: 'u1',
        status: 'ativo',
        data_inicio: '2026-12-10T14:00:00',
        data_fim: '2026-12-10T15:00:00',
        ativo: {
          id: 'a2',
          nome: 'Projetor Epson',
          codigo_patrimonio: 'PAT-002',
          categoria: 'Projetor',
          status: 'disponivel',
        },
        usuario: { id: 'u1', nome: 'Professor João', email: 'joao@escola.local' },
      }),
      // Registro fora da semana (mês anterior)
      criar_agendamento_mock({
        id: '4',
        ativo_id: 'a2',
        usuario_id: 'u1',
        status: 'ativo',
        data_inicio: '2026-11-01T14:00:00',
        data_fim: '2026-11-01T15:00:00',
      }),
      // Registro soft-deleted
      criar_agendamento_mock({
        id: '5',
        ativo_id: 'a1',
        usuario_id: 'u1',
        status: 'ativo',
        excluido_em: '2026-12-09T12:00:00',
      }),
    ];

    const resumo = agregar_metricas_relatorio(lista, 'semanal', '2026-12-09');
    expect(resumo.total_agendamentos).toBe(3);
    expect(resumo.total_ativos).toBe(2);
    expect(resumo.total_cancelados).toBe(1);
    expect(resumo.taxa_cancelamento_percentual).toBe(33.3);

    expect(resumo.ranking_ativos[0].ativo_id).toBe('a1');
    expect(resumo.ranking_ativos[0].total_agendamentos).toBe(2);
    expect(resumo.ranking_ativos[0].ativos).toBe(1);
    expect(resumo.ranking_ativos[0].cancelados).toBe(1);
    expect(resumo.ranking_ativos[1].ativo_id).toBe('a2');
    expect(resumo.ranking_ativos[1].total_agendamentos).toBe(1);

    expect(resumo.agendamentos_por_usuario[0].usuario_id).toBe('u1');
    expect(resumo.agendamentos_por_usuario[0].total_agendamentos).toBe(2);
    expect(resumo.agendamentos_por_usuario[1].usuario_id).toBe('u2');
    expect(resumo.agendamentos_por_usuario[1].total_agendamentos).toBe(1);
  });
});

describe('Relatórios — Exportação CSV Segura (BOM + OWASP CSV Injection)', () => {
  it('neutraliza fórmulas iniciadas por =, +, -, @, tab e CR e escapa aspas', () => {
    expect(sanitizar_celula_csv('=CMD|" /C calc"!A0')).toBe('"\'=CMD|"" /C calc""!A0"');
    expect(sanitizar_celula_csv('+1+1')).toBe('"\'+1+1"');
    expect(sanitizar_celula_csv('-2+3')).toBe('"\'-2+3"');
    expect(sanitizar_celula_csv('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(sanitizar_celula_csv('\tcmd')).toBe('"\'\tcmd"');
    expect(sanitizar_celula_csv('\rcmd')).toBe('"\'\rcmd"');
    expect(sanitizar_celula_csv('Sala "A"')).toBe('"Sala ""A"""');
  });

  it('gera CSV com BOM UTF-8, cabeçalhos PT-BR e payload neutralizado', () => {
    const registro_malicioso = criar_agendamento_mock({
      local_uso: '=CMD|" /C calc"!A0',
      finalidade: '+SUM(1,2)',
    });

    const csv = gerar_csv_relatorio([registro_malicioso]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(
      '"Equipamento","Patrimônio","Categoria","Usuário","Local de Uso","Finalidade","Início","Término","Status"',
    );
    expect(csv).toContain('"\'=CMD|"" /C calc""!A0"');
    expect(csv).toContain('"\'+SUM(1,2)"');
  });
});
