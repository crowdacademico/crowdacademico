import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';
import { CAMPANHA_COLUNAS_SELECT } from '../constants/campanha.constants';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { CampanhaRequestCreate } from '../dto/request/campanha.request-create';
import { CampanhaResponse } from '../dto/response/campanha.response';

// As regras de negócio (prazo, meta, simultâneas) são triggers do banco (DOCUMENTACAO_BD.md [05-K-2]). `modelo` só
// entra se vier, para o banco aplicar o DEFAULT.
@Injectable()
export class CampanhaServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    dto: CampanhaRequestCreate,
    idUsuario: number,
  ): Promise<CampanhaResponse> {
    if (dto.videoApresentacaoUrl?.trim() && dto.idImagemCapa != null) {
      throw new BadRequestException(
        'Escolha o vídeo de apresentação ou a imagem de capa, não os dois.',
      );
    }

    const linha = await this.database
      .obterBanco()
      .insertInto('campanha')
      .values({
        id_usuario: idUsuario,
        id_area_conhecimento: dto.idAreaConhecimento,
        titulo: dto.titulo,
        ...(dto.modelo ? { modelo: dto.modelo } : {}),
        meta_financeira: dto.metaFinanceira.toString(),
        descricao: dto.descricao ?? null,
        data_inicio: dto.dataInicio ? new Date(dto.dataInicio) : null,
        data_fim: dto.dataFim ? new Date(dto.dataFim) : null,
        video_apresentacao_url: dto.videoApresentacaoUrl ?? null,
        id_imagem_capa: dto.idImagemCapa ?? null,
        ...(dto.capaNoBanner !== undefined
          ? { capa_no_banner: dto.capaNoBanner }
          : {}),
      })
      .returning(CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirstOrThrow()
      // pol_campanha_insert (04): só pesquisador com o perfil ativo cria campanha.
      .catch(
        recusaDaRlsVira403(
          'Só pesquisador com o perfil ativo pode criar campanhas. Se o seu perfil estiver suspenso, o motivo e o prazo aparecem em Minha Conta > Perfil.',
        ),
      );

    return CampanhaConverter.paraResponseDto(linha);
  }
}
