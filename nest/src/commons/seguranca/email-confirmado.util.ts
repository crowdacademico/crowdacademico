import { ForbiddenException } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import type { DB } from '../database/db.types';

// Sem e-mail confirmado, a pessoa entra mas não vira pesquisadora, não envia campanha e não comenta; apoiar pode
// (DOCUMENTACAO_BACKEND.md §19). Fica no Nest porque é regra de uso, não de integridade.
export async function exigirEmailConfirmado(
  db: Kysely<DB>,
  acao: string,
): Promise<void> {
  const resultado = await sql<{ confirmado: boolean | null }>`
    SELECT email_verificado AS confirmado FROM usuario WHERE id_usuario = public.id_usuario_atual()
  `.execute(db);
  if (resultado.rows[0]?.confirmado === false) {
    throw new ForbiddenException(
      `Confirme o seu e-mail para ${acao}. Abra o link que enviamos para a sua caixa de entrada ou peça outro no aviso do topo da página.`,
    );
  }
}
