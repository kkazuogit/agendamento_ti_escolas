import { describe, expect, it } from 'vitest';
import {
  criar_esquema_agendamento,
  verificar_sobreposicao_horarios,
  type IntervaloAgendamentoExistente,
} from '../../src/lib/validacoes_agendamentos';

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
