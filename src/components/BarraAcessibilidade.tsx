import { Contrast, Moon, Sun } from 'lucide-react';
import type { ConfiguracaoAcessibilidade, DirecaoFonte } from '../lib/acessibilidade';
import { DicaInfo } from './DicaInfo';

interface BarraAcessibilidadeProps {
  configuracao: ConfiguracaoAcessibilidade;
  ao_alterar_fonte: (direcao: DirecaoFonte) => void;
  ao_alternar_tema: () => void;
  ao_alternar_contraste: () => void;
}

export function BarraAcessibilidade({
  configuracao,
  ao_alterar_fonte,
  ao_alternar_tema,
  ao_alternar_contraste,
}: BarraAcessibilidadeProps) {
  return (
    <header
      data-testid="barra_acessibilidade"
      className="superficie_card border-b px-4 py-2.5"
      aria-label="Barra de acessibilidade"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">
            Agendamento de TI — Escolas
          </span>
          <DicaInfo
            data_testid="dica_acessibilidade"
            titulo="Ajuda sobre acessibilidade"
            texto="Use A-, A e A+ para ajustar o tamanho do texto, alterne entre tema claro e escuro ou ative o alto contraste. Suas preferências ficam salvas neste navegador."
          />
        </div>

        <nav
          aria-label="Controles de acessibilidade"
          className="flex flex-wrap items-center gap-2"
        >
          <div className="flex items-center gap-1" role="group" aria-label="Tamanho da fonte">
            <button
              type="button"
              data-testid="btn_fonte_diminuir"
              aria-label="Diminuir tamanho da fonte"
              aria-pressed={configuracao.tamanho_fonte === 'pequeno'}
              onClick={() => ao_alterar_fonte('diminuir')}
              className="superficie_card rounded px-2.5 py-1 text-xs font-semibold hover:opacity-80"
            >
              A-
            </button>
            <button
              type="button"
              data-testid="btn_fonte_padrao"
              aria-label="Restaurar tamanho padrão da fonte"
              aria-pressed={configuracao.tamanho_fonte === 'normal'}
              onClick={() => ao_alterar_fonte('padrao')}
              className="superficie_card rounded px-2.5 py-1 text-xs font-semibold hover:opacity-80"
            >
              A
            </button>
            <button
              type="button"
              data-testid="btn_fonte_aumentar"
              aria-label="Aumentar tamanho da fonte"
              aria-pressed={configuracao.tamanho_fonte === 'grande'}
              onClick={() => ao_alterar_fonte('aumentar')}
              className="superficie_card rounded px-2.5 py-1 text-xs font-semibold hover:opacity-80"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            data-testid="btn_alternar_tema"
            aria-label={
              configuracao.tema === 'escuro'
                ? 'Ativar tema claro'
                : 'Ativar tema escuro'
            }
            aria-pressed={configuracao.tema === 'escuro'}
            onClick={ao_alternar_tema}
            className="superficie_card inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold hover:opacity-80"
          >
            {configuracao.tema === 'escuro' ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Escuro</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="btn_alternar_contraste"
            aria-label={
              configuracao.alto_contraste
                ? 'Desativar alto contraste'
                : 'Ativar alto contraste'
            }
            aria-pressed={configuracao.alto_contraste}
            onClick={ao_alternar_contraste}
            className="superficie_card inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold hover:opacity-80"
          >
            <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Alto Contraste</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
