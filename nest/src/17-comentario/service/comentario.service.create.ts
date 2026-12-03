import { exigirEmailConfirmado } from '../../commons/seguranca/email-confirmado.util';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { COMENTARIO_COLUNAS_SELECT } from '../constants/comentario.constants';
import { ComentarioConverter } from '../dto/converter/comentario.converter';
import { ComentarioRequestCreate } from '../dto/request/comentario.request-create';
import { ComentarioResponse } from '../dto/response/comentario.response';

// Todo comentário nasce sem endosso (RF-098); o banco zera endossado e ordem_endosso de qualquer forma.
@Injectable()
export class ComentarioServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    dto: ComentarioRequestCreate,
    idPesquisador: number,
  ): Promise<ComentarioResponse> {
    await exigirEmailConfirmado(this.database.getDb(), 'comentar');
    const linha = await this.database
      .getDb()
      .insertInto('comentario')
      .values({
        id_campanha: dto.idCampanha,
        id_pesquisador: idPesquisador,
        conteudo: dto.conteudo,
        endossado: false,
        ordem_endosso: null,
      })
      .returning(COMENTARIO_COLUNAS_SELECT)
      .executeTakeFirstOrThrow();

    return ComentarioConverter.paraResponseDto(linha);
  }
}
