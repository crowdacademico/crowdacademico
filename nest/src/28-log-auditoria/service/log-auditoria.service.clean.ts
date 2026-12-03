import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { rodarERegistrar } from '../../commons/agendamento/tarefa-automatica';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Limpeza diária pelas funções do banco (DOCUMENTACAO_BD.md [05-L]), cada uma com seu prazo em configuracoes
// (0 = guardar para sempre): log de auditoria, IP do aceite de contribuição (Termo de Uso, item 5.9), notificações
// resolvidas e sessões encerradas (Marco Civil). PG_POOL: roda fora do HTTP.
@Injectable()
export class LogAuditoriaServiceClean {
  private readonly logger = new Logger(LogAuditoriaServiceClean.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // 1x por dia, de madrugada: o prazo é medido em dias e o DELETE é o único
  // trabalho pesado, então convém fora do horário de uso.
  @Cron('0 3 * * *')
  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção da função SQL vira unhandledRejection e o
    // Node moderno derruba o processo por causa de um job de limpeza.
    try {
      await rodarERegistrar(
        this.pool,
        this.logger,
        'limpar_log_auditoria',
        (n) =>
          `${n} registro(s) de log_auditoria apagado(s) por passar do prazo de retenção.`,
      );

      await rodarERegistrar(
        this.pool,
        this.logger,
        'limpar_ip_aceite_contribuicao',
        (n) =>
          `${n} IP(s) de aceite de contribuição apagado(s) por passar do prazo de retenção.`,
      );

      await rodarERegistrar(
        this.pool,
        this.logger,
        'limpar_notificacoes_antigas',
        (n) =>
          `${n} notificação(ões) já resolvida(s) apagada(s) por passar do prazo de guarda.`,
      );

      await rodarERegistrar(
        this.pool,
        this.logger,
        'limpar_sessoes_antigas',
        (n) =>
          `${n} sessão(ões) encerrada(s) apagada(s) por passar do prazo de guarda.`,
      );
    } catch (erro) {
      this.logger.error(
        `Falha na limpeza por prazo de retenção (log de auditoria, IP de aceite, notificações ou sessões): ${mensagemDoErro(erro)}`,
      );
    }
  }
}
