import { colunaId } from './1-coluna-id';
import { colunaNome } from './2-coluna-nome';
import { colunaTexto } from './3-coluna-texto';
import { colunaCurta } from './4-coluna-curta';
import { FORMATOS, type Formato } from './formatos';

// Tipo de coluna = formato (formatos.tsx: mostra, busca, ordena) + espaço (id, nome, texto, curta, em 5-crud.css).
// conteudo cresce e quebra, com piso pelo maior valor da lista; curta nunca quebra.
export interface TipoColuna extends Formato {
  classe: string;
  largura?: 'conteudo' | 'curta';
}

export const TIPOS_COLUNA = {
  id: colunaId,
  nome: colunaNome,
  texto: colunaTexto,
  numero: colunaCurta(FORMATOS.numero),
  simNao: colunaCurta(FORMATOS.simNao),
  status: colunaCurta(FORMATOS.texto),
  // Código de formato fixo (ex.: código CNPq "1.00.00.00-3"): curto e centralizado como status, sem quebrar.
  codigo: colunaCurta(FORMATOS.texto),
  // Dinheiro alinhado à ESQUERDA (centralizado fica esquisito), cabeçalho e valores;
  // continua curta (largura do maior valor, sem quebrar).
  dinheiro: { ...colunaCurta(FORMATOS.dinheiro), classe: 'crud-tabela__col--curta' },
  data: colunaCurta(FORMATOS.data),
  dataHora: colunaCurta(FORMATOS.dataHora),
  espera: colunaCurta(FORMATOS.espera),
} satisfies Record<string, TipoColuna>;

export type NomeTipoColuna = keyof typeof TIPOS_COLUNA;
