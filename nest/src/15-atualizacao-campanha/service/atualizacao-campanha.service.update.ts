import { Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { ATUALIZACAO_CAMPANHA_COLUNAS_SELECT } from '../constants/atualizacao-campanha.constants';
import { AtualizacaoCampanhaConverter } from '../dto/converter/atualizacao-campanha.converter';
import { AtualizacaoCampanhaRequestUpdate } from '../dto/request/atualizacao-campanha.request-update';
import { AtualizacaoCampanhaResponse } from '../dto/response/atualizacao-campanha.response';
import { AnexoAtualizacaoServiceFindAll } from './anexo-atualizacao.service.findall';

@Injectable()
export class AtualizacaoCampanhaServiceUpdate {
  constructor(
    private readonly database: DatabaseService,
    private readonly anexos: AnexoAtualizacaoServiceFindAll,
  ) {}

  async executar(
    id: number,
    dto: AtualizacaoCampanhaRequestUpdate,
  ): Promise<AtualizacaoCampanhaResponse> {
    const campos = camposParaAtualizar({
      titulo: dto.titulo,
      conteudo: dto.conteudo,
      ativo: dto.ativo,
      motivo_moderacao: dto.motivoModeracao,
    });

    const linha = await this.database
      .obterBanco()
      .updateTable('atualizacao_campanha')
      .set(campos)
      .where('id_atualizacao', '=', id)
      .returning(ATUALIZACAO_CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirst();

    if (!linha) {
      // pol_atualizacao_update (04): dono da campanha OU atualizacao_moderar.
      return await distinguir404ou403(
        this.database.obterBanco(),
        'atualizacao_campanha',
        { id_atualizacao: id },
        'Atualização de campanha não encontrada.',
        'Sem permissão para editar esta atualização.',
      );
    }

    const anexos = await this.anexos.porAtualizacao([id]);
    return AtualizacaoCampanhaConverter.paraResponseDto(linha, anexos.get(id));
  }
}
