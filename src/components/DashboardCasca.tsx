import { useState } from 'react';
import { Calendar, FileSpreadsheet, Laptop, LogOut, ArrowLeft } from 'lucide-react';
import type { DadosPerfil, ModuloSistema } from '../types/dominio';
import { DicaInfo } from './DicaInfo';
import { ModuloAtivos } from './ModuloAtivos';

interface DashboardCascaProps {
  perfil: DadosPerfil;
  ao_sair: () => void;
}

export function DashboardCasca({ perfil, ao_sair }: DashboardCascaProps) {
  const [modulo_ativo, set_modulo_ativo] = useState<ModuloSistema>('inicio');
  const eh_admin = perfil.perfil === 'admin';

  return (
    <section
      data-testid="dashboard_casca"
      className="mx-auto max-w-6xl px-4 py-8"
      aria-labelledby="titulo_dashboard"
    >
      <div className="superficie_card mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h1 id="titulo_dashboard" className="text-2xl font-bold">
            Painel de Controle
          </h1>
          <p className="texto_suave mt-1 text-sm">
            Olá, <strong data-testid="nome_usuario_logado">{perfil.nome}</strong> ({perfil.email}) — Perfil:{' '}
            <span
              data-testid="badge_perfil_usuario"
              className="rounded border borda_padrao px-2 py-0.5 text-xs font-semibold uppercase"
            >
              {eh_admin ? 'Administrador' : 'Usuário'}
            </span>
          </p>
        </div>

        <button
          type="button"
          data-testid="btn_sair"
          onClick={ao_sair}
          aria-label="Sair do sistema"
          className="superficie_card inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold hover:opacity-80"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sair</span>
        </button>
      </div>

      {modulo_ativo === 'inicio' ? (
        <div className="grid gap-6 md:grid-cols-3">
          {eh_admin && (
            <article
              data-testid="card_modulo_ativos"
              className="superficie_card flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <Laptop className="h-6 w-6" aria-hidden="true" />
                  <DicaInfo
                    data_testid="dica_modulo_ativos"
                    titulo="Sobre o módulo de Ativos"
                    texto="Apenas administradores podem cadastrar, editar, colocar em manutenção ou excluir ativos de TI."
                  />
                </div>
                <h2 className="text-lg font-bold">Ativos de TI</h2>
                <p className="texto_suave mt-1 text-sm">
                  Gerencie notebooks, projetores, tablets e demais equipamentos da escola.
                </p>
              </div>
              <button
                type="button"
                data-testid="btn_acessar_ativos"
                onClick={() => set_modulo_ativo('ativos')}
                className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
              >
                Gerenciar Ativos
              </button>
            </article>
          )}

          <article
            data-testid="card_modulo_agendamentos"
            className="superficie_card flex flex-col justify-between rounded-xl p-5"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <Calendar className="h-6 w-6" aria-hidden="true" />
                <DicaInfo
                  data_testid="dica_modulo_agendamentos"
                  titulo="Sobre o módulo de Agendamentos"
                  texto="Reserve equipamentos disponíveis escolhendo data, horário, local de uso e finalidade, com bloqueio automático de conflitos."
                />
              </div>
              <h2 className="text-lg font-bold">Agendamentos</h2>
              <p className="texto_suave mt-1 text-sm">
                Consulte a grade de horários e reserve equipamentos disponíveis.
              </p>
            </div>
            <button
              type="button"
              data-testid="btn_acessar_agendamentos"
              onClick={() => set_modulo_ativo('agendamentos')}
              className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
            >
              Acessar Agendamentos
            </button>
          </article>

          <article
            data-testid="card_modulo_relatorios"
            className="superficie_card flex flex-col justify-between rounded-xl p-5"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
                <DicaInfo
                  data_testid="dica_modulo_relatorios"
                  titulo="Sobre o módulo de Relatórios"
                  texto="Visualize agendamentos diários, semanais ou mensais e exporte os dados em formato CSV."
                />
              </div>
              <h2 className="text-lg font-bold">Relatórios</h2>
              <p className="texto_suave mt-1 text-sm">
                Acompanhe a utilização dos recursos e exporte planilhas CSV.
              </p>
            </div>
            <button
              type="button"
              data-testid="btn_acessar_relatorios"
              onClick={() => set_modulo_ativo('relatorios')}
              className="botao_primario mt-5 w-full rounded-md px-4 py-2 text-sm font-semibold"
            >
              Acessar Relatórios
            </button>
          </article>
        </div>
      ) : modulo_ativo === 'ativos' ? (
        <ModuloAtivos
          perfil={perfil}
          ao_voltar={() => set_modulo_ativo('inicio')}
        />
      ) : (
        <div
          data-testid="painel_modulo_placeholder"
          className="superficie_card rounded-xl p-6"
        >
          <button
            type="button"
            data-testid="btn_voltar_dashboard"
            onClick={() => set_modulo_ativo('inicio')}
            className="superficie_card mb-4 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold hover:opacity-80"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao painel</span>
          </button>
          <h2 className="text-xl font-bold capitalize">Módulo: {modulo_ativo}</h2>
          <p className="texto_suave mt-2 text-sm">
            Estrutura base pronta. As funcionalidades completas deste módulo serão entregues nas próximas etapas.
          </p>
        </div>
      )}
    </section>
  );
}
