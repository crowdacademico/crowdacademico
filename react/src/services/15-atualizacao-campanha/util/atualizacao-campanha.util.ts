import type { AtualizacaoCampanhaResponse } from '../type/atualizacao-campanha.type';

// Mais recente primeiro, só as publicadas (ativo). Uma regra só para a página da campanha, a página de atualizações
// e as publicações do perfil do pesquisador.
export function ordenarAtualizacoes(lista: AtualizacaoCampanhaResponse[]): AtualizacaoCampanhaResponse[] {
  return lista
    .filter((atualizacao) => atualizacao.ativo)
    .sort((a, b) => Date.parse(b.publicadoEm) - Date.parse(a.publicadoEm));
}
