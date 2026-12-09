import { BadRequestException, Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { CAMPANHA_COLUNAS_SELECT } from '../constants/campanha.constants';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { CampanhaRequestUpdate } from '../dto/request/campanha.request-update';
import { CampanhaResponse } from '../dto/response/campanha.response';

@Injectable()
export class CampanhaServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    id: number,
    dto: CampanhaRequestUpdate,
  ): Promise<CampanhaResponse> {
    if (dto.videoApresentacaoUrl?.trim() && dto.idImagemCapa != null) {
      throw new BadRequestException(
        'Escolha o vídeo de apresentação ou a imagem de capa, não os dois.',
      );
    }

    const campos = camposParaAtualizar({
      titulo: dto.titulo,
      id_area_conhecimento: dto.idAreaConhecimento,
      modelo: dto.modelo,
      meta_financeira:
        dto.metaFinanceira !== undefined
          ? dto.metaFinanceira.toString()
          : undefined,
      descricao: dto.descricao,
      data_inicio:
        dto.dataInicio !== undefined ? new Date(dto.dataInicio) : undefined,
      data_fim: dto.dataFim !== undefined ? new Date(dto.dataFim) : undefined,
      video_apresentacao_url: dto.videoApresentacaoUrl,
      id_imagem_capa: dto.idImagemCapa,
      capa_no_banner: dto.capaNoBanner,
    });

    const linha = await this.database
      .obterBanco()
      .updateTable('campanha')
      .set(campos)
      .where('id_campanha', '=', id)
      .returning(CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirst();

    if (!linha) {
      // pol_campanha_update (04): dono OU campanha_editar/campanha_aprovar/
      // campanha_rejeitar. A existência é conferida pela MESMA sessão, então
      // uma campanha ainda invisível pra quem pediu (fora do alcance de
      // pol_campanha_select também) devolve 404 aqui - não vaza que existe.
      return await distinguir404ou403(
        this.database.obterBanco(),
        'campanha',
        { id_campanha: id },
        'Campanha não encontrada.',
        'Sem permissão para editar esta campanha.',
      );
    }

    return CampanhaConverter.paraResponseDto(linha);
  }
}
