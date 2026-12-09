import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { CampanhaServiceFindOne } from './campanha.service.findone';
import { CampanhaResponse } from '../dto/response/campanha.response';

// Reagenda rascunho ou rejeitada mantendo a duração. deslizar_datas_campanha() (DOCUMENTACAO_BD.md [05-K-2]) confere
// dono e status e move as datas e os marcos de uma vez; os erros chegam traduzidos pelo PostgresExceptionFilter.
@Injectable()
export class CampanhaServiceShiftDates {
  constructor(
    private readonly database: DatabaseService,
    private readonly findOne: CampanhaServiceFindOne,
  ) {}

  async executar(
    id: number,
    novaDataInicio: string,
  ): Promise<CampanhaResponse> {
    await sql`SELECT public.deslizar_datas_campanha(${id}, ${novaDataInicio}::timestamptz)`.execute(
      this.database.obterBanco(),
    );
    return this.findOne.executar(id);
  }
}
