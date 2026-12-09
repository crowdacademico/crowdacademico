import { Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { AreaConhecimentoConverter } from '../dto/converter/area-conhecimento.converter';
import { AreaConhecimentoRequestUpdate } from '../dto/request/area-conhecimento.request-update';
import { AreaConhecimentoResponse } from '../dto/response/area-conhecimento.response';

@Injectable()
export class AreaConhecimentoServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idAreaConhecimento: number,
    dto: AreaConhecimentoRequestUpdate,
  ): Promise<AreaConhecimentoResponse> {
    const db = this.database.obterBanco();

    const campos = camposParaAtualizar({ nome: dto.nome, ativo: dto.ativo });

    const linha = await db
      .updateTable('area_conhecimento')
      .set(campos)
      .where('id_area_conhecimento', '=', idAreaConhecimento)
      .returningAll()
      .executeTakeFirst();

    if (!linha) {
      // pol_area_update (04): exige tem_permissao('area_conhecimento_
      // gerenciar'). 0 linhas afetadas sem erro é a RLS filtrando -
      // diferencia de "não existe" com uma segunda consulta (SELECT já é
      // USING(true), sempre enxerga a linha se ela existir).
      return await distinguir404ou403(
        db,
        'area_conhecimento',
        { id_area_conhecimento: idAreaConhecimento },
        `Área de conhecimento ${idAreaConhecimento} não encontrada`,
        'Sem permissão para editar esta área de conhecimento.',
      );
    }

    return AreaConhecimentoConverter.paraResponseDto(linha);
  }
}
