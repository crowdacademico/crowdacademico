import { Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { PerfilPesquisadorRequestUpdate } from '../dto/request/perfil-pesquisador.request-update';

// alterar_perfil_pesquisador_de_outro() (DOCUMENTACAO_BD.md [03-P-3]): pol_perfil_update só libera o dono, então
// editar o perfil de outra pessoa é só por esta função, com permissão própria.
@Injectable()
export class PerfilPesquisadorServiceUpdateForOther {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idUsuario: number,
    dto: PerfilPesquisadorRequestUpdate,
  ): Promise<void> {
    const resultado = await sql<{
      alterar_perfil_pesquisador_de_outro: boolean;
    }>`SELECT public.alterar_perfil_pesquisador_de_outro(${idUsuario}, ${dto.tipoVinculo}, ${dto.vinculoInstitucional ?? null}, ${dto.tituloAcademico})`.execute(
      this.database.obterBanco(),
    );
    if (resultado.rows[0]?.alterar_perfil_pesquisador_de_outro !== true) {
      throw new NotFoundException('Perfil de pesquisador não encontrado.');
    }
  }
}
