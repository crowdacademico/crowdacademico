import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarAreaComPai } from '../util/area-conhecimento.util.query';
import { AreaConhecimentoConverter } from '../dto/converter/area-conhecimento.converter';
import { AreaConhecimentoResponse } from '../dto/response/area-conhecimento.response';

@Injectable()
export class AreaConhecimentoServiceFindOne {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idAreaConhecimento: number,
  ): Promise<AreaConhecimentoResponse> {
    // pol_area_select (04): USING(true) - mesma leitura pública do findall.
    const linha = await consultarAreaComPai(this.database.obterBanco())
      .where('area.id_area_conhecimento', '=', idAreaConhecimento)
      .executeTakeFirst();

    if (!linha) {
      throw new NotFoundException(
        `Área de conhecimento ${idAreaConhecimento} não encontrada`,
      );
    }

    return AreaConhecimentoConverter.paraResponseDto(linha);
  }
}
