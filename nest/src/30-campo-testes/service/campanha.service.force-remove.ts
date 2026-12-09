import { Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';

// forcar_exclusao_campanha() (DOCUMENTACAO_BD.md [03-E-2]): ignora o status, com campanha_excluir_forcado, para
// limpar cenários de teste. O DELETE normal só vale para rascunho.
@Injectable()
export class CampanhaServiceForceRemove {
  constructor(private readonly database: DatabaseService) {}

  async executar(id: number): Promise<void> {
    const resultado = await sql<{ forcar_exclusao_campanha: boolean }>`
      SELECT public.forcar_exclusao_campanha(${id})
    `.execute(this.database.obterBanco());
    if (!resultado.rows[0].forcar_exclusao_campanha) {
      throw new NotFoundException('Campanha não encontrada.');
    }
  }
}
