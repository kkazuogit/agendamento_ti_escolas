import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface RegistroErroTelemetria {
  timestamp: string;
  mensagem: string;
  pilha: string;
  pilha_componentes?: string;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryEstado {
  possui_erro: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryEstado> {
  state: ErrorBoundaryEstado = {
    possui_erro: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryEstado {
    return { possui_erro: true };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    const registro_erro: RegistroErroTelemetria = {
      timestamp: new Date().toISOString(),
      mensagem: erro.message || 'Erro desconhecido',
      pilha: erro.stack || '',
      pilha_componentes: info.componentStack || undefined,
    };
    console.error('Erro inesperado capturado pelo ErrorBoundary:', registro_erro);
  }

  ao_recarregar = () => {
    window.location.reload();
  };

  render() {
    if (this.state.possui_erro) {
      return (
        <div
          data-testid="erro_inesperado_container"
          role="alert"
          className="mx-auto my-12 max-w-lg rounded-xl border border-red-300 bg-red-50 p-6 text-center text-red-900 shadow-sm"
        >
          <h1 className="text-xl font-bold">Algo deu errado</h1>
          <p className="mt-2 text-sm">
            Ocorreu um erro inesperado na interface. Recarregue a página para continuar.
          </p>
          <button
            type="button"
            data-testid="btn_recarregar_aplicacao"
            onClick={this.ao_recarregar}
            className="botao_primario mt-4 rounded-md px-4 py-2 text-sm font-semibold"
          >
            Recarregar página
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
