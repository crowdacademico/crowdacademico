import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DB } from './db.types';

// O mesmo bloco de 5 linhas se repetia em ~27 services: um UPDATE/DELETE que afetou 0 linhas pode ser "não
// existe" OU "existe mas a RLS bloqueou" (dono/permissão faltando), e só um SELECT à parte (sempre visível,
// pol_*_select costuma ser mais aberta que pol_*_update/delete) distingue os dois; sem isso, todo mundo sem
// permissão veria 404 (vaza que existe) em vez do 403 correto.
//
// `sql.table`/`sql.ref` (não string interpolada direto): identificador escapado corretamente pelo Kysely, mesmo
// sem risco real de injeção aqui (tabela/coluna são sempre literais escritos no código, nunca entrada do
// usuário). Via `sql` em vez do query builder tipado porque os genéricos do Kysely (`selectFrom<TB>`) não
// resolvem bem quando TB é um type parameter abstrato, não uma união de literais.
//
// `filtro` é um objeto coluna -> valor: chave simples ({ id_campanha: id }), chave composta ({ id_usuario,
// id_papel }) ou chave mais condição ({ id_usuario, deletado: false }); todas as colunas entram com AND.
//
// `mensagemProibido` é a mensagem INTEIRA, não um template: alguns chamadores (ex.: CampanhaServiceRemove,
// CampanhaServiceSubmit) combinam a regra de permissão com uma regra de negócio na mesma frase ("só é possível
// excluir uma campanha em rascunho, e só o dono..."), então forçar um "Sem permissão para {acao}" genérico
// mudaria o texto que o usuário vê.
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
