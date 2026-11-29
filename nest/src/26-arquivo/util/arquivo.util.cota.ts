import { BadRequestException } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { DB } from '../../commons/database/db.types';

// Quanto a conta já ocupa no armazenamento (só arquivos ativos), para a cota por usuário. SUM de integer volta bigint, que
// o driver `pg` devolve como STRING (evita perda de precisão silenciosa): sem o Number(), "usado + novo" concatenaria
// texto em vez de somar.
export async function bytesUsadosPelaConta(
  db: Kysely<DB>,
  idUsuario: number,
): Promise<number> {
  const uso = await db
    .selectFrom('arquivo')
    .select((eb) => eb.fn.sum<string | null>('tamanho_bytes').as('total'))
    .where('id_usuario_upload', '=', idUsuario)
    .where('ativo', '=', true)
    .executeTakeFirst();
  return Number(uso?.total ?? 0);
}

export function erroCotaExcedida(cotaBytes: number): BadRequestException {
  return new BadRequestException(
    `Cota de armazenamento excedida (limite de ` +
      `${Math.round(cotaBytes / 1024 / 1024)}MB por conta). ` +
      `Remova algum arquivo antes de enviar um novo.`,
  );
}
