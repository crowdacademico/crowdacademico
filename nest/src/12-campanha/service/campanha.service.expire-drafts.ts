import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { rodarERegistrar } from '../../commons/agendamento/tarefa-automatica';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Apaga o rascunho abandonado depois de configuracoes.campanha_rascunho_ttl_horas. Mesmo padrão de
// CampanhaServiceCloseExpired.
@Injectable()
export class CampanhaServiceExpireDrafts {
  private readonly logger = new Logger(CampanhaServiceExpireDrafts.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // De hora em hora: o prazo é em horas, e a limpeza não tem pressa.
  @Cron('0 * * * *')
  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção vinda da função SQL vira `unhandledRejection` (o @Cron chama este método
    // sem `await` de ninguém), e o Node moderno derruba o processo inteiro por causa de um job de limpeza.
    // Mesmo tratamento nos 3 crons do sistema, ver CampanhaServiceCloseExpired e
    // PerfilPesquisadorServiceReactivateExpired.
    try {
      await rodarERegistrar(
        this.pool,
        this.logger,
        'expirar_campanhas_rascunho',
        (n) =>
          `${n} campanha(s) rascunho abandonada(s) expirada(s) automaticamente.`,
      );
    } catch (erro) {
      this.logger.error(
        `Falha ao expirar campanhas em rascunho: ${mensagemDoErro(erro)}`,
      );
    }
  }
}
