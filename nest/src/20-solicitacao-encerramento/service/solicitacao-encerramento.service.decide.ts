import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { SolicitacaoEncerramentoRequestDecide } from '../dto/request/solicitacao-encerramento.request-decide';
import { SolicitacaoEncerramentoResponse } from '../dto/response/solicitacao-encerramento.response';
import { buscarSolicitacaoComDetalhes } from '../util/solicitacao-encerramento.util.with-details';

// decidir_solicitacao_encerramento() (03): aprova (e encerra a campanha) ou rejeita (com justificativa) um pedido
// pendente, gravando quem decidiu e quando (RF-069, RF-070).
@Injectable()
export class SolicitacaoEncerramentoServiceDecide {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    id: number,
    dto: SolicitacaoEncerramentoRequestDecide,
  ): Promise<SolicitacaoEncerramentoResponse> {
    const db = this.database.obterBanco();
    await sql`SELECT public.decidir_solicitacao_encerramento(${id}, ${dto.aprovar}, ${dto.justificativa?.trim() ?? null})`.execute(
      db,
    );
    return buscarSolicitacaoComDetalhes(db, id);
  }
}
