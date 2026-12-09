import { Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { MotivoDenunciaConverter } from '../dto/converter/motivo-denuncia.converter';
import { MotivoDenunciaRequestUpdate } from '../dto/request/motivo-denuncia.request-update';
import { MotivoDenunciaResponse } from '../dto/response/motivo-denuncia.response';

@Injectable()
export class MotivoDenunciaServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idMotivo: number,
    dto: MotivoDenunciaRequestUpdate,
  ): Promise<MotivoDenunciaResponse> {
    const db = this.database.obterBanco();

    const campos = camposParaAtualizar({
      descricao: dto.descricao,
      tipo: dto.tipo,
      ativo: dto.ativo,
    });

    const linha = await db
      .updateTable('motivo_denuncia')
      .set(campos)
      .where('id_motivo', '=', idMotivo)
      .returningAll()
      .executeTakeFirst();

    if (!linha) {
      // pol_motivo_update (04): exige tem_permissao('motivo_denuncia_
      // gerenciar'). 0 linhas afetadas sem erro é a RLS filtrando -
      // diferencia de "não existe" com uma segunda consulta (SELECT já é
      // USING(true), sempre enxerga a linha se ela existir).
      return await distinguir404ou403(
        db,
        'motivo_denuncia',
        { id_motivo: idMotivo },
        `Motivo de denúncia ${idMotivo} não encontrado`,
        'Sem permissão para editar este motivo de denúncia.',
      );
    }

    return MotivoDenunciaConverter.paraResponseDto(linha);
  }
}
