import { ConflictException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoServiceFindPending } from './termo-uso.service.find-pending';

// Aceite da versão vigente pendente (RF-015). O id vem da tela para provar o texto lido; se a vigente mudou no
// meio, 409 e a tela recarrega. Sem nada pendente, não é erro.
@Injectable()
export class TermoUsoServiceAccept {
  constructor(
    private readonly database: DatabaseService,
    private readonly termoPendente: TermoUsoServiceFindPending,
  ) {}

  async executar(
    idTermo: number,
    idUsuario: number,
    ip: string | undefined,
  ): Promise<void> {
    const pendente = await this.termoPendente.idPendente(idUsuario);
    if (pendente === null) return;
    if (pendente !== idTermo) {
      throw new ConflictException(
        'Esta não é mais a versão vigente do termo. Recarregue a página para ler a versão atual.',
      );
    }

    await this.database
      .obterBanco()
      .insertInto('usuario_termo')
      .values({
        id_usuario: idUsuario,
        id_termo: idTermo,
        ip_aceite: ip ?? null,
      })
      .onConflict((oc) => oc.columns(['id_usuario', 'id_termo']).doNothing())
      .execute();
  }
}
