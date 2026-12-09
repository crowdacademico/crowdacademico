import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { CampanhaRequestCreate } from '../../12-campanha/dto/request/campanha.request-create';
import { CampanhaResponse } from '../../12-campanha/dto/response/campanha.response';
import { CampanhaServiceFindOne } from '../../12-campanha/service/campanha.service.findone';

// criar_campanha_para_outro() (DOCUMENTACAO_BD.md [03-E-1]): pol_campanha_insert exige o próprio usuário, então
// criar em nome de outro só por esta função, com campanha_criar_para_outro.
@Injectable()
export class CampanhaServiceCreateForOther {
  constructor(
    private readonly database: DatabaseService,
    private readonly findOne: CampanhaServiceFindOne,
  ) {}

  async executar(
    idUsuarioAlvo: number,
    dto: CampanhaRequestCreate,
  ): Promise<CampanhaResponse> {
    const resultado = await sql<{ criar_campanha_para_outro: number }>`
      SELECT public.criar_campanha_para_outro(
        ${idUsuarioAlvo},
        ${dto.idAreaConhecimento},
        ${dto.titulo},
        ${dto.modelo ?? null}::modelo_campanha,
        ${dto.metaFinanceira},
        ${dto.descricao ?? null},
        ${dto.dataInicio ? new Date(dto.dataInicio) : null}::timestamptz,
        ${dto.dataFim ? new Date(dto.dataFim) : null}::timestamptz,
        ${dto.videoApresentacaoUrl ?? null},
        ${dto.idImagemCapa ?? null}::int
      )
    `.execute(this.database.obterBanco());
    return this.findOne.executar(resultado.rows[0].criar_campanha_para_outro);
  }
}
