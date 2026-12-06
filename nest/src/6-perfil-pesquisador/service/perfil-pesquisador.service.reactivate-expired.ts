import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { rodarERegistrar } from '../../commons/agendamento/tarefa-automatica';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Chama reativar_pesquisadores_vencidos() (05) de tempos em tempos, para a suspensão de pesquisador expirar no prazo.
// Mesmo padrão, mesmo PG_POOL direto e mesma limitação de CampanhaServiceCloseExpired (DOCUMENTACAO_BACKEND.md §7.4).
@Injectable()
export class PerfilPesquisadorServiceReactivateExpired {
  private readonly logger = new Logger(
    PerfilPesquisadorServiceReactivateExpired.name,
  );

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // Mesmo intervalo de CampanhaServiceCloseExpired (15 min) - varredura
  // simples por status_pesquisador + suspenso_ate, barata.
  @Cron('*/15 * * * *')
  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção vinda da função SQL vira `unhandledRejection` (o @Cron chama este método
    // sem `await` de ninguém), e o Node moderno derruba o processo inteiro por causa de um job periódico. Mesmo
    // tratamento nos 3 crons do sistema.
    try {
      await rodarERegistrar(
        this.pool,
        this.logger,
        'reativar_pesquisadores_vencidos',
        (n) =>
          `${n} pesquisador(es) reativado(s) automaticamente (prazo de suspensão vencido).`,
      );
    } catch (erro) {
      this.logger.error(
        `Falha ao reativar pesquisadores suspensos: ${mensagemDoErro(erro)}`,
      );
    }
  }
}
