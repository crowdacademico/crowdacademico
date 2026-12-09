import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { PapelResponse } from '../dto/response/papel.response';

@Injectable()
export class PapelServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  async executar(): Promise<PapelResponse[]> {
    // Catálogo público (pol_papel_select), do maior cargo para o menor (ordem_exibicao, DOCUMENTACAO_BD.md [01-B]).
    const papeis = await this.database
      .obterBanco()
      .selectFrom('papel')
      .select(['id_papel', 'nome', 'codigo', 'descricao', 'ordem_exibicao'])
      .orderBy('ordem_exibicao')
      .execute();

    return papeis.map((p) => ({
      idPapel: p.id_papel,
      nome: p.nome,
      codigo: p.codigo,
      descricao: p.descricao,
      ordemExibicao: p.ordem_exibicao,
    }));
  }
}
