// Separado de `rodape-paginacao.tsx`: react-refresh exige que um arquivo de COMPONENTE só exporte componentes;
// constante/tipo compartilhado vai num arquivo próprio.
export const TAMANHOS_PAGINA = [10, 20, 30, 'todos'] as const;

// number, não só as opções do menu: o tamanho pode vir da URL.
export type TamanhoPagina = number | 'todos';
