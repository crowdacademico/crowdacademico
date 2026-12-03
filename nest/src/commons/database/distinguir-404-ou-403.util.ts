import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DB } from './db.types';

// UPDATE/DELETE com 0 linhas pode ser "não existe" ou "a RLS barrou"; um SELECT à parte separa 404 de 403.
// filtro é coluna -> valor, com AND. mensagemProibido é a frase inteira, porque alguns chamadores juntam
// permissão e regra de negócio na mesma mensagem.
type Filtro<TB extends keyof DB> = Partial<
  Record<keyof DB[TB] & string, number | string | boolean>
>;

function condicoesDoFiltro<TB extends keyof DB>(filtro: Filtro<TB>) {
  return sql.join(
    Object.entries(filtro).map(
      ([coluna, valor]) => sql`${sql.ref(coluna)} = ${valor}`,
    ),
    sql` AND `,
  );
}

async function existe<TB extends keyof DB>(
  db: Kysely<DB>,
  tabela: TB,
  filtro: Filtro<TB>,
): Promise<boolean> {
  const resultado = await sql<{ existe: number }>`
    SELECT 1 AS existe FROM ${sql.table(tabela)} WHERE ${condicoesDoFiltro(filtro)} LIMIT 1
  `.execute(db);
  return resultado.rows.length > 0;
}

export async function distinguir404ou403<TB extends keyof DB>(
  db: Kysely<DB>,
  tabela: TB,
  filtro: Filtro<TB>,
  mensagemNaoEncontrado: string,
  mensagemProibido: string,
): Promise<never> {
  if (!(await existe(db, tabela, filtro))) {
    throw new NotFoundException(mensagemNaoEncontrado);
  }
  throw new ForbiddenException(mensagemProibido);
}

// Para ação feita por função do banco que não diz se achou o registro (devolve VOID): chamar DEPOIS da função,
// que já recusou com 403 quem não tem permissão. Se o registro não existe, 404 em vez de um "deu certo" falso.
export async function exigirQueExista<TB extends keyof DB>(
  db: Kysely<DB>,
  tabela: TB,
  filtro: Filtro<TB>,
  mensagemNaoEncontrado: string,
): Promise<void> {
  if (!(await existe(db, tabela, filtro))) {
    throw new NotFoundException(mensagemNaoEncontrado);
  }
}

// DELETE pelo filtro e, se nada foi apagado, 404 ou 403 (distinguir404ou403): o "excluir" inteiro de um registro
// que nada mais referencia. Registro que outras tabelas podem estar usando vai por excluirComContagemDeUso, que
// também diz onde está em uso.
export async function excluirOu404ou403<TB extends keyof DB>(
  db: Kysely<DB>,
  tabela: TB,
  filtro: Filtro<TB>,
  mensagemNaoEncontrado: string,
  mensagemProibido: string,
): Promise<void> {
  const resultado =
    await sql`DELETE FROM ${sql.table(tabela)} WHERE ${condicoesDoFiltro(filtro)}`.execute(
      db,
    );
  if ((resultado.numAffectedRows ?? 0n) === 0n) {
    await distinguir404ou403(
      db,
      tabela,
      filtro,
      mensagemNaoEncontrado,
      mensagemProibido,
    );
  }
}
