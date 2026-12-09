import { Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';

@Injectable()
export class UsuarioServiceRemove {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<void> {
    const db = this.database.obterBanco();

    // Lido ANTES da função: depois dela, usuario.deletado vira TRUE e pol_usuario_select (04) esconde a linha
    // de quem não tem 'usuario_visualizar_sensivel' (o caso mais comum: a própria pessoa).
    const usuarioAntes = await db
      .selectFrom('usuario')
      .select('id_usuario')
      .where('id_usuario', '=', idUsuario)
      .executeTakeFirst();

    // `usuario` não tem DELETE (soft delete, DOCUMENTACAO_BD.md [03-O]): excluir_conta_usuario() só agenda a exclusão,
    // e a foto continua até a exclusão definitiva (UsuarioServiceFinishDeletions).
    await sql`SELECT public.excluir_conta_usuario(${idUsuario})`.execute(db);
    // Depois da função (que já recusou quem não tem permissão): conta que não existe, ou já excluída, é 404.
    if (!usuarioAntes) {
      throw new NotFoundException(`Usuário ${idUsuario} não encontrado`);
    }
  }
}
