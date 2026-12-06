import { describe, expect, it } from 'vitest';
import {
  criar_esquema_agendamento,
  filtrar_agendamentos,
  formatar_data_hora_ptbr,
  traduzir_erro_agendamento,
  verificar_sobreposicao_horarios,
  type IntervaloAgendamentoExistente,
} from '../../src/lib/validacoes_agendamentos';
import type { AgendamentoDetalhado } from '../../src/types/dominio';

describe('Validações de Agendamento (Schema Zod)', () => {
  const agora_ref = new Date('2026-12-10T10:00:00.000Z');
  const esquema = criar_esquema_agendamento(agora_ref);

  it('aceita agendamento válido no futuro', () => {
    const resultado = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T11:00:00.000Z',
      data_fim: '2026-12-10T12:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    expect(resultado.success).toBe(true);
  });

  it('rejeita data de início no passado', () => {
    const resultado = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T09:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues.some((i) => i.path.includes('data_inicio'))).toBe(true);
    }
  });

  it('rejeita data_fim menor ou igual a data_inicio', () => {
    const resultado_igual = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T11:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    const resultado_menor = esquema.safeParse({
      ativo_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      data_inicio: '2026-12-10T12:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      local_uso: 'Sala 101',
      finalidade: 'Aula de programação',
    });

    expect(resultado_igual.success).toBe(false);
    expect(resultado_menor.success).toBe(false);
  });

  it('rejeita campos obrigatórios vazios', () => {
    const resultado = esquema.safeParse({
      ativo_id: '',
      data_inicio: '',
      data_fim: '',
      local_uso: ' ',
      finalidade: '',
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const campos = resultado.error.issues.map((i) => String(i.path[0]));
      expect(campos).toContain('ativo_id');
      expect(campos).toContain('data_inicio');
      expect(campos).toContain('data_fim');
      expect(campos).toContain('local_uso');
      expect(campos).toContain('finalidade');
    }
  });
});

describe('Função pura verificar_sobreposicao_horarios', () => {
  const existentes: IntervaloAgendamentoExistente[] = [
    {
      id: 'ag-1',
      ativo_id: 'ativo-1',
      data_inicio: '2026-12-10T08:00:00.000Z',
      data_fim: '2026-12-10T09:00:00.000Z',
      status: 'ativo',
      excluido_em: null,
    },
    {
      id: 'ag-cancelado',
      ativo_id: 'ativo-1',
      data_inicio: '2026-12-10T10:00:00.000Z',
      data_fim: '2026-12-10T11:00:00.000Z',
      status: 'cancelado',
      excluido_em: null,
    },
  ];

  it('detecta sobreposição parcial e total para o mesmo ativo', () => {
    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T08:30:00.000Z',
        '2026-12-10T09:30:00.000Z',
        existentes,
      ),
    ).toBe(true);

    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T07:30:00.000Z',
        '2026-12-10T09:30:00.000Z',
        existentes,
      ),
    ).toBe(true);
  });

  it('permite intervalos encostados (09:00-10:00 após 08:00-09:00)', () => {
    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T09:00:00.000Z',
        '2026-12-10T10:00:00.000Z',
        existentes,
      ),
    ).toBe(false);

    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T07:00:00.000Z',
        '2026-12-10T08:00:00.000Z',
        existentes,
      ),
    ).toBe(false);
  });

  it('ignora agendamentos cancelados e outros ativos', () => {
    expect(
      verificar_sobreposicao_horarios(
        'ativo-1',
        '2026-12-10T10:00:00.000Z',
        '2026-12-10T11:00:00.000Z',
        existentes,
      ),
    ).toBe(false);

    expect(
      verificar_sobreposicao_horarios(
        'ativo-2',
        '2026-12-10T08:00:00.000Z',
        '2026-12-10T09:00:00.000Z',
        existentes,
      ),
    ).toBe(false);
  });
});

describe('Função pura traduzir_erro_agendamento', () => {
  it('retorna mensagem padrão quando a mensagem está ausente ou vazia', () => {
    expect(traduzir_erro_agendamento()).toBe(
      'Não foi possível concluir a operação no agendamento.',
    );
    expect(traduzir_erro_agendamento('')).toBe(
      'Não foi possível concluir a operação no agendamento.',
    );
  });

  it('traduz erros de conflito de horário', () => {
    expect(traduzir_erro_agendamento('Conflito de horário detectado')).toBe(
      'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
    );
    expect(traduzir_erro_agendamento('Equipamento JÁ ESTÁ AGENDADO neste período')).toBe(
      'Conflito de horário: este equipamento já está reservado no intervalo selecionado.',
    );
  });

  it('traduz erros de equipamento indisponível, em manutenção ou excluído', () => {
    const esperado = 'Este equipamento não está disponível para agendamento no momento.';
    expect(traduzir_erro_agendamento('Ativo indisponível')).toBe(esperado);
    expect(traduzir_erro_agendamento('Equipamento em manutenção')).toBe(esperado);
    expect(traduzir_erro_agendamento('Registro excluído')).toBe(esperado);
  });

  it('traduz erro de data de término anterior ou igual à data de início', () => {
    expect(traduzir_erro_agendamento('data_fim deve ser posterior à data de início')).toBe(
      'A data de término deve ser posterior à data de início.',
    );
  });

  it('traduz erros de permissão e RLS', () => {
    const esperado = 'Você não tem permissão para alterar este agendamento.';
    expect(traduzir_erro_agendamento('new row violates row-level security policy')).toBe(esperado);
    expect(traduzir_erro_agendamento('permission denied for table agendamentos')).toBe(esperado);
  });

  it('retorna mensagem genérica para erros desconhecidos', () => {
    expect(traduzir_erro_agendamento('Erro inesperado de banco')).toBe(
      'Erro ao processar o agendamento. Verifique os dados e tente novamente.',
    );
  });
});

describe('Função pura filtrar_agendamentos', () => {
  const base_agendamentos: AgendamentoDetalhado[] = [
    {
      id: 'ag-1',
      ativo_id: 'at-1',
      usuario_id: 'user-1',
      data_inicio: '2026-12-10T12:00:00',
      data_fim: '2026-12-10T14:00:00',
      local_uso: 'Laboratório 01',
      finalidade: 'Aula de Redes',
      status: 'ativo',
      cancelado_em: null,
      excluido_em: null,
      criado_em: '2026-12-01T10:00:00Z',
      atualizado_em: '2026-12-01T10:00:00Z',
      ativo: {
        id: 'at-1',
        nome: 'Projetor Epson',
        codigo_patrimonio: 'PAT-001',
        categoria: 'Audiovisual',
        status: 'disponivel',
      },
      usuario: {
        id: 'user-1',
        nome: 'Professor João',
        email: 'joao@escola.local',
      },
    },
    {
      id: 'ag-2',
      ativo_id: 'at-2',
      usuario_id: 'user-2',
      data_inicio: '2026-12-11T15:00:00',
      data_fim: '2026-12-11T16:00:00',
      local_uso: 'Auditório',
      finalidade: 'Palestra de Segurança',
      status: 'cancelado',
      cancelado_em: '2026-12-02T10:00:00Z',
      excluido_em: null,
      criado_em: '2026-12-01T11:00:00Z',
      atualizado_em: '2026-12-02T10:00:00Z',
      ativo: null,
      usuario: null,
    },
    {
      id: 'ag-excluido',
      ativo_id: 'at-1',
      usuario_id: 'user-1',
      data_inicio: '2026-12-10T12:00:00',
      data_fim: '2026-12-10T13:00:00',
      local_uso: 'Sala 10',
      finalidade: 'Removido',
      status: 'ativo',
      cancelado_em: null,
      excluido_em: '2026-12-03T10:00:00Z',
      criado_em: '2026-12-01T12:00:00Z',
      atualizado_em: '2026-12-03T10:00:00Z',
      ativo: null,
      usuario: null,
    },
    {
      id: 'ag-data-invalida',
      ativo_id: 'at-3',
      usuario_id: 'user-1',
      data_inicio: 'data-invalida',
      data_fim: '2026-12-12T10:00:00',
      local_uso: 'Biblioteca',
      finalidade: 'Estudo dirigido',
      status: 'ativo',
      cancelado_em: null,
      excluido_em: null,
      criado_em: '2026-12-01T13:00:00Z',
      atualizado_em: '2026-12-01T13:00:00Z',
      ativo: {
        id: 'at-3',
        nome: 'Notebook Dell',
        codigo_patrimonio: 'PAT-003',
        categoria: 'Informática',
        status: 'disponivel',
      },
      usuario: {
        id: 'user-1',
        nome: 'Professor João',
        email: 'joao@escola.local',
      },
    },
  ];

  it('oculta registros com exclusão lógica e filtra por escopo e status', () => {
    const todos = filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', '', '');
    expect(todos.map((item) => item.id)).toEqual(['ag-1', 'ag-2', 'ag-data-invalida']);

    const meus_ativos = filtrar_agendamentos(base_agendamentos, 'meus', 'user-1', 'ativo', '', '');
    expect(meus_ativos.map((item) => item.id)).toEqual(['ag-1', 'ag-data-invalida']);

    const apenas_cancelados = filtrar_agendamentos(
      base_agendamentos,
      'todos',
      'user-1',
      'cancelado',
      '',
      '',
    );
    expect(apenas_cancelados.map((item) => item.id)).toEqual(['ag-2']);
  });

  it('filtra por data específica ignorando datas inválidas', () => {
    const por_data = filtrar_agendamentos(
      base_agendamentos,
      'todos',
      'user-1',
      'todos',
      '',
      '2026-12-10',
    );
    expect(por_data.map((item) => item.id)).toEqual(['ag-1', 'ag-data-invalida']);
  });

  it('filtra por termo de busca em ativo, patrimônio, usuário, local, finalidade e data formatada', () => {
    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'epson', '').map(
        (i) => i.id,
      ),
    ).toEqual(['ag-1']);

    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'pat-001', '').map(
        (i) => i.id,
      ),
    ).toEqual(['ag-1']);

    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'professor joão', '').map(
        (i) => i.id,
      ),
    ).toEqual(['ag-1', 'ag-data-invalida']);

    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'auditório', '').map(
        (i) => i.id,
      ),
    ).toEqual(['ag-2']);

    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'palestra', '').map(
        (i) => i.id,
      ),
    ).toEqual(['ag-2']);

    const data_formatada = formatar_data_hora_ptbr('2026-12-10T12:00:00');
    expect(
      filtrar_agendamentos(
        base_agendamentos,
        'todos',
        'user-1',
        'todos',
        data_formatada.slice(0, 10),
        '',
      ).map((i) => i.id),
    ).toEqual(['ag-1']);

    expect(
      filtrar_agendamentos(base_agendamentos, 'todos', 'user-1', 'todos', 'inexistente', ''),
    ).toEqual([]);
  });
});
