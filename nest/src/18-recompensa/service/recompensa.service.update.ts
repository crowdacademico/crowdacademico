import { Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { RecompensaConverter } from '../dto/converter/recompensa.converter';
import { RecompensaRequestUpdate } from '../dto/request/recompensa.request-update';
import { RecompensaResponse } from '../dto/response/recompensa.response';

// Com alguém no mural, mudar o valor mínimo ou desativar é recusado pelo banco (fn_recompensa_trava, 05, 91067).
@Injectable()
export class RecompensaServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idRecompensa: number,
    dto: RecompensaRequestUpdate,
  ): Promise<RecompensaResponse> {
    const linha = await this.database
      .obterBanco()
      .updateTable('recompensa')
      .set(
        camposParaAtualizar({
          descricao:
            dto.descricao !== undefined
              ? dto.descricao?.trim() || null
              : undefined,
          valor_minimo:
            dto.valorMinimo !== undefined
              ? dto.valorMinimo.toFixed(2)
              : undefined,
          ativo: dto.ativo,
        }),
      )
      .where('id_recompensa', '=', idRecompensa)
      .returningAll()
      .executeTakeFirst();

    if (!linha) {
      return await distinguir404ou403(
        this.database.obterBanco(),
        'recompensa',
        { id_recompensa: idRecompensa },
        'Recompensa não encontrada.',
        'Só o dono da campanha altera a recompensa dela.',
      );
    }
    return RecompensaConverter.paraResponseDto(linha);
  }
}
