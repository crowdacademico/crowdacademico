import { Injectable } from '@nestjs/common';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';

@Injectable()
export class CampanhaServiceRemove {
  constructor(private readonly database: DatabaseService) {}

  async executar(id: number): Promise<void> {
    const linha = await this.database
      .obterBanco()
      .deleteFrom('campanha')
      .where('id_campanha', '=', id)
      .returning('id_campanha')
      .executeTakeFirst();

    if (!linha) {
      // pol_campanha_delete (04): só rascunho, do dono ou de quem tem campanha_editar; a rejeitada some sozinha quando
      // o prazo de reenvio vence. Campanha invisível para quem pediu dá 404, sem revelar que existe.
      await distinguir404ou403(
        this.database.obterBanco(),
        'campanha',
        { id_campanha: id },
        'Campanha não encontrada.',
        'Só é possível excluir uma campanha em rascunho, e só o dono (ou quem tem permissão) pode fazer isso.',
      );
    }
  }
}
