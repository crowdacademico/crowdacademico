// A conta da paginação no navegador, como função pura: cada chamador guarda a página do seu jeito (URL ou
// useState). 'todos' vira uma página só.
export interface ResultadoPaginacaoClientSide<T> {
  totalPaginas: number;
  paginaAtual: number;
  itensPagina: T[];
}

export function paginarClientSide<T>(
  itens: T[],
  pagina: number,
  tamanhoPagina: number | 'todos',
): ResultadoPaginacaoClientSide<T> {
  const totalPaginas = tamanhoPagina === 'todos' ? 1 : Math.max(1, Math.ceil(itens.length / tamanhoPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const itensPagina =
    tamanhoPagina === 'todos' ? itens : itens.slice((paginaAtual - 1) * tamanhoPagina, paginaAtual * tamanhoPagina);
  return { totalPaginas, paginaAtual, itensPagina };
}
