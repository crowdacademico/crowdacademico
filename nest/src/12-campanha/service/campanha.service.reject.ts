import { Injectable } from '@nestjs/common';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { CAMPANHA_COLUNAS_SELECT } from '../constants/campanha.constants';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { exigirAguardandoAprovacao } from '../util/campanha.util.require-pending';
import { CampanhaRequestReject } from '../dto/request/campanha.request-reject';
import { CampanhaResponse } from '../dto/response/campanha.response';

// campanha não tem coluna de motivo: o texto vai para historico_rejeicao (DOCUMENTACAO_BD.md [01-E]), na mesma
// transação da requisição. trg_campanha_valida_transicao só deixa passar quem tem campanha_rejeitar.
@Injectable()
export class CampanhaServiceReject {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    id: number,
    idAdmin: number,
    dto: CampanhaRequestReject,
  ): Promise<CampanhaResponse> {
    const linha = await this.database
      .obterBanco()
      .updateTable('campanha')
      .set({
        status: 'rejeitado',
        id_admin: idAdmin,
      })
      .where('id_campanha', '=', id)
      .where('status', '=', 'aguardando_aprovacao')
      .returning(CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirst();

    if (!linha) {
      await exigirAguardandoAprovacao(
        this.database.obterBanco(),
        id,
        'rejeitar',
      );
      return await distinguir404ou403(
        this.database.obterBanco(),
        'campanha',
        { id_campanha: id },
        'Campanha não encontrada.',
        'Sem permissão para rejeitar esta campanha.',
      );
    }

    await this.database
      .obterBanco()
      .insertInto('historico_rejeicao')
      .values({
        id_campanha: id,
        id_usuario_dono: linha.id_usuario,
        titulo_campanha: linha.titulo,
        id_admin: idAdmin,
        justificativa: dto.justificativa,
      })
      .execute();

    return CampanhaConverter.paraResponseDto(linha);
  }
}
