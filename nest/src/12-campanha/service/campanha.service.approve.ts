import { Injectable } from '@nestjs/common';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { CAMPANHA_COLUNAS_SELECT } from '../constants/campanha.constants';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { exigirAguardandoAprovacao } from '../util/campanha.util.require-pending';
import { CampanhaResponse } from '../dto/response/campanha.response';

// Sem checagem de permissão aqui: pol_campanha_update e trg_campanha_valida_transicao (92001) decidem, e o banco
// carimba a taxa e confere a completude (DOCUMENTACAO_BD.md [05-K-2]).
@Injectable()
export class CampanhaServiceApprove {
  constructor(private readonly database: DatabaseService) {}

  async executar(id: number, idAdmin: number): Promise<CampanhaResponse> {
    const linha = await this.database
      .obterBanco()
      .updateTable('campanha')
      .set({
        status: 'ativo',
        aprovado_em: new Date(),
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
        'aprovar',
      );
      return await distinguir404ou403(
        this.database.obterBanco(),
        'campanha',
        { id_campanha: id },
        'Campanha não encontrada.',
        'Sem permissão para aprovar esta campanha.',
      );
    }

    return CampanhaConverter.paraResponseDto(linha);
  }
}
