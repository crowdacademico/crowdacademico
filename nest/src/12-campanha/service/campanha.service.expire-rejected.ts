import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { rodarERegistrar } from '../../commons/agendamento/tarefa-automatica';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Exclui a campanha rejeitada que passou do prazo de reenvio (campanha_rejeitada_prazo_dias); o histórico de rejeições
// fica. Mesmo padrão de CampanhaServiceExpireDrafts.
@Injectable()
export class CampanhaServiceExpireRejected {
  private readonly logger = new Logger(CampanhaServiceExpireRejected.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // 1x por hora: o prazo é medido em dias, atrasar 1h não machuca ninguém.
  @Cron('0 * * * *')
  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção da função SQL vira unhandledRejection e o
    // Node moderno derruba o processo por causa de um job de limpeza. Mesmo
    // tratamento dos outros jobs agendados do sistema.
    try {
      await rodarERegistrar(
        this.pool,
        this.logger,
        'expirar_campanhas_rejeitadas',
        (n) =>
          `${n} campanha(s) rejeitada(s) excluída(s) por prazo de reenvio vencido.`,
      );
    } catch (erro) {
      this.logger.error(
        `Falha ao expirar campanhas rejeitadas: ${mensagemDoErro(erro)}`,
      );
    }
  }
}
