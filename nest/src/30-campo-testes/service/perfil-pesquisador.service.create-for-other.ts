import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { prepararCpfParaGravar } from '../../commons/seguranca/cpf-cifra.util';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoServiceFindActive } from '../../5-termo-uso/service/termo-uso.service.find-active';
import { PerfilPesquisadorRequestCreateForOther } from '../dto/perfil-pesquisador.request-create-for-other';
import { PerfilPesquisadorResponse } from '../../6-perfil-pesquisador/dto/response/perfil-pesquisador.response';
import { PerfilPesquisadorServiceFindOne } from '../../6-perfil-pesquisador/service/perfil-pesquisador.service.findone';

// criar_perfil_pesquisador_para_outro() (DOCUMENTACAO_BD.md [03-P-2]): pol_perfil_insert só deixa criar o próprio
// perfil, então criar para outra conta é só por esta função. O aceite do Termo, se vier, é gravado em nome do alvo.
@Injectable()
export class PerfilPesquisadorServiceCreateForOther {
  constructor(
    private readonly database: DatabaseService,
    private readonly findOne: PerfilPesquisadorServiceFindOne,
    private readonly termoUsoServiceAtivo: TermoUsoServiceFindActive,
  ) {}

  async executar(
    idUsuarioAlvo: number,
    dto: PerfilPesquisadorRequestCreateForOther,
    idUsuarioAutenticado: number,
    ip: string | undefined,
  ): Promise<PerfilPesquisadorResponse> {
    const cpf = prepararCpfParaGravar(dto.cpf);
    const vinculoInstitucional =
      dto.tipoVinculo === 'institucional'
        ? (dto.vinculoInstitucional ?? null)
        : null;
    const db = this.database.obterBanco();

    await sql`
      SELECT public.criar_perfil_pesquisador_para_outro(
        ${idUsuarioAlvo},
        ${cpf.criptografado},
        ${cpf.hash},
        ${dto.tipoVinculo}::tipo_vinculo,
        ${vinculoInstitucional},
        ${dto.tituloAcademico}::titulo_academico
      )
    `.execute(db);

    if (dto.aceiteTermos) {
      const termoAtivo = await this.termoUsoServiceAtivo.executar(
        'upgrade_pesquisador',
      );
      await sql`SELECT public.registrar_aceite_termo(${idUsuarioAlvo}, ${termoAtivo.idTermo}, ${ip ?? null})`.execute(
        db,
      );
    }

    return this.findOne.executar(idUsuarioAlvo, idUsuarioAutenticado);
  }
}
