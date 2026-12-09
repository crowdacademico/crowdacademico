import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { AutorizacaoService } from '../../commons/seguranca/autorizacao.service';
import { SuspensaoResponseDto } from '../../commons/moderacao/dto/suspensao.response.dto';
import { PERMISSOES_VER_USUARIOS } from '../../1-usuario/constants/usuario.constants';

// suspender_pesquisador() (DOCUMENTACAO_BD.md [03-P]) é idempotente: já suspenso não dá erro. Recusas: sem
// permissão (92014, 403) e motivo vazio (90020, 400).
@Injectable()
export class PerfilPesquisadorServiceSuspend {
  constructor(
    private readonly database: DatabaseService,
    private readonly autorizacao: AutorizacaoService,
  ) {}

  async buscarSuspensao(idUsuario: number): Promise<SuspensaoResponseDto> {
    // Ver é de quem abre a ficha do usuário (o Alterar Usuário mostra esta seção); suspender continua só com
    // usuario_suspender, conferido dentro de suspender_pesquisador.
    await this.autorizacao.exigirProprioOuPermissao(
      idUsuario,
      PERMISSOES_VER_USUARIOS,
      'Você só pode ver a suspensão do seu próprio perfil.',
    );
    const linha = await this.database
      .obterBanco()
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
      this.database.obterBanco(),
    );
  }
}
