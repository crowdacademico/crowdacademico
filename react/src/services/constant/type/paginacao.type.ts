// Teto do backend em qualquer listagem (paginacao.util.ts no Nest). As telas pedem o máximo e paginam no
// navegador.
export const TAMANHO_PAGINA_MAXIMO_API = 500;

// Envelope das listagens (ResultadoPaginado do Nest); o X.api.ts desembrulha .dados.
export interface ResultadoPaginado<T> {
  dados: T[];
  total: number;
  pagina: number;
  tamanho: number;
}

// Desembrulha .dados e avisa quando o backend cortou a lista no teto, em vez de truncar em silêncio.
export function desembrulharPaginado<T>(rotulo: string) {
  return (resposta: ResultadoPaginado<T>): T[] => {
    if (resposta.total > resposta.dados.length) {
      console.warn(
        `Listagem de ${rotulo} truncada: exibindo ${resposta.dados.length} de ${resposta.total}. Paginação no servidor precisa ser implementada.`,
      );
    }
    return resposta.dados;
  };
}
