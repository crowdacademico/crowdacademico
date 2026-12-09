import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { LINK_ACADEMICO_COLUNAS_SELECT } from '../constants/link-academico.constants';
import { LinkAcademicoConverter } from '../dto/converter/link-academico.converter';
import { LinkAcademicoRequestCreate } from '../dto/request/link-academico.request-create';
import { LinkAcademicoResponse } from '../dto/response/link-academico.response';

// Tipo permitido no perfil e limite de links são triggers do banco (DOCUMENTACAO_BD.md [05-K-1]), traduzidas
// pelo PostgresExceptionFilter; não se repetem aqui.
@Injectable()
export class LinkAcademicoServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    dto: LinkAcademicoRequestCreate,
    idUsuario: number,
  ): Promise<LinkAcademicoResponse> {
    const linha = await this.database
      .obterBanco()
      .insertInto('link_academico')
      .values({
        id_usuario: idUsuario,
        id_tipolink: dto.idTipoLink,
        url: dto.url,
        rotulo: dto.rotulo ?? null,
        ordem: dto.ordem ?? null,
      })
      .returning(LINK_ACADEMICO_COLUNAS_SELECT)
      .executeTakeFirstOrThrow();

    return LinkAcademicoConverter.paraResponseDto(linha);
  }
}
