import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { ARMAZENAMENTO_SERVICE } from '../../commons/storage/storage.constants';
import type { ArmazenamentoService } from '../../commons/storage/storage.service.interface';
import {
  ResultadoPaginado,
  paginar,
} from '../../commons/database/paginacao.util';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { CampanhaRequestList } from '../dto/request/campanha.request-list';
import { CampanhaResponse } from '../dto/response/campanha.response';
import { selecionarCampanhaComNomes } from '../util/campanha.util.with-names';

// pol_campanha_select (04) já decide QUAIS linhas aparecem (status
// público, ou dono, ou relatorio_visualizar) - os filtros abaixo são só
// conveniência de navegação por cima do que a RLS já deixou visível,
// nunca uma segunda camada de autorização.
@Injectable()
export class CampanhaServiceFindAll {
  constructor(
    private readonly database: DatabaseService,
    @Inject(ARMAZENAMENTO_SERVICE)
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  async executar(
    filtro: CampanhaRequestList = {},
  ): Promise<ResultadoPaginado<CampanhaResponse>> {
    // Ordena por id (catálogo ordena por ID, sempre): `criado_em` do seed nem sempre bate com a ordem de
    // inserção real (algumas linhas foram seedadas com timestamp retroativo), então a ordem por data ficava
    // embaralhada em relação ao id; por ID é estável e previsível.
    let query = selecionarCampanhaComNomes(this.database.obterBanco()).orderBy(
      'campanha.id_campanha',
    );

    if (filtro.status !== undefined) {
      query = query.where('campanha.status', '=', filtro.status);
    }
    if (filtro.idAreaConhecimento !== undefined) {
      query = query.where(
        'campanha.id_area_conhecimento',
        '=',
        filtro.idAreaConhecimento,
      );
    }
    if (filtro.idUsuario !== undefined) {
      query = query.where('campanha.id_usuario', '=', filtro.idUsuario);
    }

    const resultado = await paginar(query, {
      pagina: filtro.pagina,
      tamanho: filtro.tamanho,
    });

    return {
      ...resultado,
      dados: resultado.dados.map((linha) =>
        CampanhaConverter.paraResponseDto(linha, this.armazenamento),
      ),
    };
  }
}
