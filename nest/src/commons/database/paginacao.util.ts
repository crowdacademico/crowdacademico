import { SelectQueryBuilder } from 'kysely';

// Troque o .execute() final por paginar(query, paginacao): nenhum findall sem LIMIT. O padrão de 500 é teto de
// segurança, não paginação de tela (DOCUMENTACAO_BACKEND.md §2.7); listas grandes escolhem um tamanho pequeno.
const TAMANHO_PAGINA_PADRAO = 500;
const TAMANHO_PAGINA_MAXIMO = 500;

export interface ParametrosPaginacao {
  pagina?: number;
  tamanho?: number;
}

export interface ResultadoPaginado<T> {
  dados: T[];
  total: number;
  pagina: number;
  tamanho: number;
}

export async function paginar<DB, TB extends keyof DB, O>(
  query: SelectQueryBuilder<DB, TB, O>,
  parametros: ParametrosPaginacao = {},
): Promise<ResultadoPaginado<O>> {
  const pagina = Math.max(1, parametros.pagina ?? 1);
  const tamanho = Math.min(
    TAMANHO_PAGINA_MAXIMO,
    Math.max(1, parametros.tamanho ?? TAMANHO_PAGINA_PADRAO),
  );

  // Kysely é imutável: dados e contagem partem da mesma query. Em sequência, não Promise.all: é uma conexão só, e o
  // pg avisa que query simultânea no mesmo client vai deixar de funcionar. O cast é porque o TS não resolve o tipo
  // genérico depois de clearSelect().
  const dados = await query
    .limit(tamanho)
    .offset((pagina - 1) * tamanho)
    .execute();
  const contagem = (await query
    .clearSelect()
    .clearOrderBy()
    .select((eb) => eb.fn.countAll<number>().as('total'))
    .executeTakeFirstOrThrow()) as {
    total: number | string | bigint;
  };

  return {
    dados,
    // Alguns drivers (pg incluso) devolvem COUNT como string quando o valor
    // passa do range seguro de `number` do JS - `Number(...)` normaliza os
    // dois casos; pra chegar no ponto do range estourar, precisaria de mais
    // de 2^53 linhas na tabela, o que não é uma preocupação real aqui.
    total: Number(contagem.total),
    pagina,
    tamanho,
  };
}
