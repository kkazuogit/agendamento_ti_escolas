import { useEffect, useId, useState } from 'react';
import { Info } from 'lucide-react';

interface DicaInfoProps {
  texto: string;
  titulo?: string;
  data_testid: string;
}

export function DicaInfo({ texto, titulo = 'Mais informações', data_testid }: DicaInfoProps) {
  const [aberta, set_aberta] = useState(false);
  const id_tooltip = useId();

  useEffect(() => {
    if (!aberta) return;
    function ao_pressionar_tecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        set_aberta(false);
      }
    }
    window.addEventListener('keydown', ao_pressionar_tecla);
    return () => {
      window.removeEventListener('keydown', ao_pressionar_tecla);
    };
  }, [aberta]);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        data-testid={data_testid}
        aria-label={titulo}
        aria-describedby={aberta ? id_tooltip : undefined}
        aria-expanded={aberta}
        onClick={() => set_aberta((prev) => !prev)}
        onMouseEnter={() => set_aberta(true)}
        onMouseLeave={() => set_aberta(false)}
        onBlur={() => set_aberta(false)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full border borda_padrao text-xs font-bold texto_suave hover:opacity-80"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {aberta && (
        <span
          id={id_tooltip}
          role="tooltip"
          className="superficie_card absolute left-1/2 top-full z-50 mt-2 w-64 -translate-x-1/2 rounded-md p-2.5 text-xs shadow-lg"
        >
          {texto}
        </span>
      )}
    </span>
  );
}
