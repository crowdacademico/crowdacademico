import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';

// Sem distinção 404/403: o WHERE é sempre quem está logado, então 0 linhas só quer dizer que não seguia.
@Injectable()
export class SeguirCampanhaServiceRemove {
  constructor(private readonly database: DatabaseService) {}

  async executar(idCampanha: number, idUsuario: number): Promise<void> {
    const resultado = await this.database
      .obterBanco()
      .deleteFrom('seguir_campanha')
      .where('id_campanha', '=', idCampanha)
      .where('id_usuario', '=', idUsuario)
      .executeTakeFirst();

    if (resultado.numDeletedRows === 0n) {
      throw new NotFoundException('Você não está seguindo esta campanha.');
    }
  }
}
