import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';
import { ATUALIZACAO_CAMPANHA_COLUNAS_SELECT } from '../constants/atualizacao-campanha.constants';
import { AtualizacaoCampanhaConverter } from '../dto/converter/atualizacao-campanha.converter';
import { AtualizacaoCampanhaRequestCreate } from '../dto/request/atualizacao-campanha.request-create';
import { AtualizacaoCampanhaResponse } from '../dto/response/atualizacao-campanha.response';
import { AnexoAtualizacaoServiceFindAll } from './anexo-atualizacao.service.findall';

@Injectable()
export class AtualizacaoCampanhaServiceCreate {
  constructor(
    private readonly database: DatabaseService,
    private readonly anexos: AnexoAtualizacaoServiceFindAll,
  ) {}

  async executar(
    dto: AtualizacaoCampanhaRequestCreate,
  ): Promise<AtualizacaoCampanhaResponse> {
    const db = this.database.obterBanco();
    const linha = await db
      .insertInto('atualizacao_campanha')
      .values({
        id_campanha: dto.idCampanha,
        titulo: dto.titulo,
        conteudo: dto.conteudo,
      })
      .returning(ATUALIZACAO_CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirstOrThrow()
      // pol_atualizacao_insert (04): só o dono da campanha, com o perfil de pesquisador ativo. A campanha fora da
      // situação certa tem a mensagem própria (91019).
      .catch(
        recusaDaRlsVira403(
          'Só o dono da campanha, com o perfil de pesquisador ativo, publica atualizações. Se o seu perfil estiver suspenso, o motivo e o prazo aparecem em Minha Conta > Perfil.',
        ),
      );

    const idsArquivos = dto.idsArquivos ?? [];
    if (idsArquivos.length > 0) {
      await db
        .insertInto('arquivo_atualizacao')
        .values(
          idsArquivos.map((idArquivo) => ({
            id_arquivo: idArquivo,
            id_atualizacao: linha.id_atualizacao,
          })),
        )
        .execute();
    }
    const links = dto.links ?? [];
    if (links.length > 0) {
      await db
        .insertInto('link_atualizacao')
        .values(
          links.map((link, ordem) => ({
            id_atualizacao: linha.id_atualizacao,
            id_tipolink: link.idTipoLink,
            url: link.url,
            ordem,
          })),
        )
        .execute();
    }

    const anexos = await this.anexos.porAtualizacao([linha.id_atualizacao]);
    return AtualizacaoCampanhaConverter.paraResponseDto(
      linha,
      anexos.get(linha.id_atualizacao),
    );
  }
}
