import { ConflictException } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { DB } from '../../commons/database/db.types';

// Aprovar e rejeitar só valem para campanha aguardando aprovação: isto separa o 409 (status errado) do 404/403.
// Sem o filtro, o admin rejeitaria de novo uma já rejeitada e gastaria um reenvio do pesquisador.
export async function exigirAguardandoAprovacao(
  db: Kysely<DB>,
  idCampanha: number,
  acao: 'aprovar' | 'rejeitar',
): Promise<void> {
  const atual = await db
    .selectFrom('campanha')
    .select('status')
    .where('id_campanha', '=', idCampanha)
    .executeTakeFirst();
  if (atual && atual.status !== 'aguardando_aprovacao') {
    throw new ConflictException(
      `Só é possível ${acao} uma campanha aguardando aprovação (status atual: ${atual.status}).`,
    );
  }
}
