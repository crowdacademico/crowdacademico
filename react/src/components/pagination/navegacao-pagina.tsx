// O núcleo "Página X de Y (N registros) / Anterior / números / Próxima" de RodapePaginacao (que também tem o
// <select> de tamanho), reutilizado em log-auditoria-painel.tsx (paginação server-side, sem seletor de tamanho):
// mesmo raciocínio de irmão/miolo de RodapePaginacao. `children` é onde cada chamador encaixa controles extras
// (ex.: o <select> de tamanho do RodapePaginacao).
import type { ReactNode } from 'react';

interface NavegacaoPaginaProps {
  total: number;
  paginaAtual: number;
  totalPaginas: number;
  aoMudarPagina: (pagina: number) => void;
  unidade?: string;
  children?: ReactNode;
  className?: string;
}

type ItemPagina = number | 'reticencias-inicio' | 'reticencias-fim';

// Paginação truncada, como no Material UI: primeira, última, a atual e uma vizinha de cada lado, sempre 7
// posições, para os botões não pularem.
function itensDaPaginacao(paginaAtual: number, totalPaginas: number): ItemPagina[] {
  if (totalPaginas <= 7) {
    return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
  }
  const inicioVizinhas = Math.max(Math.min(paginaAtual - 1, totalPaginas - 4), 3);
  const fimVizinhas = Math.min(Math.max(paginaAtual + 1, 5), totalPaginas - 2);
  const meio = Array.from({ length: fimVizinhas - inicioVizinhas + 1 }, (_, indice) => inicioVizinhas + indice);
  return [
    1,
    inicioVizinhas > 3 ? 'reticencias-inicio' : 2,
    ...meio,
    fimVizinhas < totalPaginas - 2 ? 'reticencias-fim' : totalPaginas - 1,
    totalPaginas,
  ];
}

// Celular: até 4 páginas, todas; acima, a primeira, a atual e a última, com "…" onde há páginas escondidas (sem as
// reticências, "1 3" parecia ter perdido a 2).
function itensDoCelular(paginaAtual: number, totalPaginas: number): ItemPagina[] {
  if (totalPaginas <= 4) {
    return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
  }
  const meio = paginaAtual !== 1 && paginaAtual !== totalPaginas ? [paginaAtual] : [];
  const primeiroDoMeio = meio[0] ?? totalPaginas;
  const ultimoDoMeio = meio[0] ?? 1;
  return [
    1,
    ...(primeiroDoMeio > 2 ? ['reticencias-inicio' as const] : []),
    ...meio,
    ...(ultimoDoMeio < totalPaginas - 1 && meio.length > 0 ? ['reticencias-fim' as const] : []),
    totalPaginas,
  ];
}

export function NavegacaoPagina({
  total,
  paginaAtual,
  totalPaginas,
  aoMudarPagina,
  unidade = 'registros',
  children,
  className,
}: NavegacaoPaginaProps) {
  const itens = itensDaPaginacao(paginaAtual, totalPaginas);

  const botoes = (lista: ItemPagina[]) =>
    lista.map((item) =>
      typeof item === 'number' ? (
        <button
          key={item}
          type="button"
          onClick={() => aoMudarPagina(item)}
          aria-label={`Página ${item}`}
          aria-current={item === paginaAtual ? 'page' : undefined}
          className={'btn min-w-10 px-2 ' + (item === paginaAtual ? 'btn-primary' : 'btn-secondary')}
        >
          {item}
        </button>
      ) : (
        <span key={item} className="px-1 texto-fraco select-none" aria-hidden="true">
          …
        </span>
      ),
    );

  return (
    <div
      className={
        'paragrafo flex items-center justify-between flex-wrap gap-3 mt-3 texto-padrao' +
        (className ? ' ' + className : '')
      }
    >
      <span>
        Página {paginaAtual} de {totalPaginas} ({total} {unidade})
      </span>
      {/* flex-wrap: no celular (375px) o seletor de tamanho, os números e os 2 botões não cabem numa linha; sem
          quebrar, a página inteira passava da largura da tela. */}
      <div className="flex items-center flex-wrap gap-3">
        {children}
        <nav aria-label="Paginação" className="flex items-center flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => aoMudarPagina(Math.max(1, paginaAtual - 1))}
            disabled={paginaAtual === 1}
            className="btn btn-secondary"
          >
            Anterior
          </button>
          {/* Computador: a paginação truncada inteira. Celular: a versão curta (itensDoCelular). */}
          <span className="hidden sm:contents">{botoes(itens)}</span>
          <span className="contents sm:hidden">{botoes(itensDoCelular(paginaAtual, totalPaginas))}</span>
          <button
            type="button"
            onClick={() => aoMudarPagina(Math.min(totalPaginas, paginaAtual + 1))}
            disabled={paginaAtual === totalPaginas}
            className="btn btn-secondary"
          >
            Próxima
          </button>
        </nav>
      </div>
    </div>
  );
}
