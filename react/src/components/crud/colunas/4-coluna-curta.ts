import type { Formato } from './formatos';
import type { TipoColuna } from './tipos-coluna';

// Valor curto (Sim/Não, status, número, dinheiro, data): centralizado e sem quebra. As do mesmo tipo na mesma
// tabela ficam com a mesma largura (generic-table.tsx). Também usada nas tabelas feitas à mão.
export const CLASSE_COLUNA_CURTA = 'crud-tabela__celula--centralizada crud-tabela__col--curta';

export function colunaCurta(formato: Formato): TipoColuna {
  return {
    ...formato,
    classe: CLASSE_COLUNA_CURTA,
    largura: 'curta',
  };
}
