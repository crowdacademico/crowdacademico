import { useRef } from 'react';

export interface ParteTela<T extends string> {
  chave: T;
  rotulo: string;
}

// Abas no topo do modal: as partes escondidas ficam montadas (hidden), para nada do que se edita se perder.
// Uma linha só, com rolagem lateral no celular.
export function FiltroPartes<T extends string>({
  partes,
  atual,
  aoEscolher,
}: {
  partes: ParteTela<T>[];
  atual: T;
  aoEscolher: (parte: T) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  return (
    <nav ref={ref} aria-label="Partes da tela" className="sticky -top-6 z-10 -mx-8 px-8 py-2 fundo-cartao border-b borda-padrao flex gap-1 overflow-x-auto">
      {partes.map((parte) => (
        <button
          key={parte.chave}
          type="button"
          aria-pressed={atual === parte.chave}
          onClick={(evento) => {
            aoEscolher(parte.chave);
            evento.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            ref.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
          }}
          className={
            'paragrafo enfase px-3 py-1.5 rounded-lg texto-herdado whitespace-nowrap shrink-0 ' +
            (atual === parte.chave ? 'fundo-sutil texto-marca' : 'texto-fraco hover-texto-forte')
          }
        >
          {parte.rotulo}
        </button>
      ))}
    </nav>
  );
}
