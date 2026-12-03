import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { AutorizacaoService } from '../../commons/seguranca/autorizacao.service';
import { SuspensaoResponseDto } from '../../commons/moderacao/dto/suspensao.response.dto';

// suspender_pesquisador() (DOCUMENTACAO_BD.md [03-P]) é idempotente: já suspenso não dá erro. Recusas: sem
// permissão (92014, 403) e motivo vazio (90020, 400).
@Injectable()
export class PerfilPesquisadorServiceSuspend {
  constructor(
    private readonly database: DatabaseService,
    private readonly autorizacao: AutorizacaoService,
  ) {}

  async buscarSuspensao(idUsuario: number): Promise<SuspensaoResponseDto> {
    await this.autorizacao.exigirProprioOuPermissao(
      idUsuario,
      'usuario_suspender',
      'Você só pode ver a suspensão do seu próprio perfil.',
    );
    const linha = await this.database
      .getDb()
      .selectFrom('perfil_pesquisador')
      .select(['suspenso_ate', 'motivo_suspensao', 'suspenso_por'])
      .where('id_usuario', '=', idUsuario)
      .executeTakeFirst();

    return {
      suspensoAte: linha?.suspenso_ate ?? null,
      motivoSuspensao: linha?.motivo_suspensao ?? null,
      suspensoPor: linha?.suspenso_por ?? null,
    };
  }

  async executar(
    idUsuario: number,
    ate: string,
    motivo: string,
  ): Promise<void> {
    await sql`SELECT public.suspender_pesquisador(${idUsuario}, ${ate}::timestamptz, ${motivo})`.execute(
      this.database.getDb(),
    );
  }
}
