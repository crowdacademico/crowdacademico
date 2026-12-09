import { exigirEmailConfirmado } from '../../commons/seguranca/email-confirmado.util';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';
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
    await exigirEmailConfirmado(this.database.obterBanco(), 'comentar');
    const linha = await this.database
      .obterBanco()
      .insertInto('comentario')
      .values({
        id_campanha: dto.idCampanha,
        id_pesquisador: idPesquisador,
        conteudo: dto.conteudo,
        endossado: false,
        ordem_endosso: null,
      })
      .returning(COMENTARIO_COLUNAS_SELECT)
      .executeTakeFirstOrThrow()
      // pol_comentario_insert (04): só o próprio pesquisador, com o perfil ativo.
      .catch(
        recusaDaRlsVira403(
          'Só pesquisador com o perfil ativo pode comentar. Se o seu perfil estiver suspenso, o motivo e o prazo aparecem em Minha Conta > Perfil.',
        ),
      );

    return ComentarioConverter.paraResponseDto(linha);
  }
}
