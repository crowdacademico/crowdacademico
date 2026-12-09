import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarAreaComPai } from '../util/area-conhecimento.util.query';
import {
  ResultadoPaginado,
  paginar,
} from '../../commons/database/paginacao.util';
import { AreaConhecimentoConverter } from '../dto/converter/area-conhecimento.converter';
import { AreaConhecimentoRequestList } from '../dto/request/area-conhecimento.request-list';
import { AreaConhecimentoResponse } from '../dto/response/area-conhecimento.response';

@Injectable()
export class AreaConhecimentoServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    filtro: AreaConhecimentoRequestList = {},
  ): Promise<ResultadoPaginado<AreaConhecimentoResponse>> {
    // pol_area_select (04_rls_policies.sql [04-C-2]) é USING(true) - catálogo
    // público, lista mesmo sem login (mesmo padrão de
    // ConfiguracoesControllerFindAll/PapelControllerFindAll).
    let query = consultarAreaComPai(this.database.obterBanco())
      // Por id, como todo catálogo: as 9 grandes áreas e depois as filhas. As filhas de uma: filtro idPai.
      .orderBy('area.id_area_conhecimento');

    // `raiz=true` sobrepõe `idPai` - ver comentário no DTO de filtro.
    if (filtro.raiz) {
      query = query.where('area.id_pai', 'is', null);
    } else if (filtro.idPai !== undefined) {
      query = query.where('area.id_pai', '=', filtro.idPai);
    }

    if (filtro.ativo !== undefined) {
      query = query.where('area.ativo', '=', filtro.ativo);
    }

    const resultado = await paginar(query, {
      pagina: filtro.pagina,
      tamanho: filtro.tamanho,
    });

    return {
      ...resultado,
      dados: resultado.dados.map((linha) =>
        AreaConhecimentoConverter.paraResponseDto(linha),
      ),
    };
  }
}
