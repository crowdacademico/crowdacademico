import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import {
  INTERVALO_TAREFA_MINUTOS,
  TAREFA_AUTOMATICA,
  cronACada,
  tarefaLigada,
  rodarERegistrar,
} from '../../commons/agendamento/tarefa-automatica';
import { PG_POOL } from '../../commons/database/database.constants';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Tarefa agendada (RF-065): vence o Pix pendente, encerra as campanhas vencidas (encerrar_campanhas_vencidas) e manda
// os lembretes de fim de campanha (RF-055). PG_POOL direto: @Cron roda fora do pipeline HTTP, e as funções são
// SECURITY DEFINER. Com o Render dormindo, só atrasa (RNF-012, DOCUMENTACAO_BACKEND.md §7.4).
@Injectable()
export class CampanhaServiceCloseExpired {
  private readonly logger = new Logger(CampanhaServiceCloseExpired.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // A cada 15 minutos - intervalo curto o bastante pra uma campanha vencida
  // não ficar "ativo" por muito tempo depois do prazo, sem martelar o banco
  // à toa (a query é uma varredura simples por status+data_fim, barata).
  // Agendada: só roda com o interruptor ligado (TAREFA_AUTOMATICA.encerrarCampanhas). "Rodar agora" da T5 chama executar() direto.
  @Cron(cronACada(INTERVALO_TAREFA_MINUTOS.encerrarCampanhas))
  async aoAgendar(): Promise<void> {
    if (
      await tarefaLigada(
        this.pool,
        TAREFA_AUTOMATICA.encerrarCampanhas,
        this.logger,
      )
    ) {
      await this.executar();
    }
  }

  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção vinda da função SQL vira `unhandledRejection` (o @Cron chama este método
    // sem `await` de ninguém), e o Node moderno derruba o processo inteiro por causa de um job periódico. Mesmo
    // tratamento nos 3 crons do sistema.
    try {
      await rodarERegistrar(
        this.pool,
        this.logger,
        'expirar_contribuicoes_pendentes',
        (n) => `${n} Pix pendente(s) vencido(s).`,
      );

      await rodarERegistrar(
        this.pool,
        this.logger,
        'encerrar_campanhas_vencidas',
        (n) => `${n} campanha(s) vencida(s) encerrada(s) automaticamente.`,
      );

      // Lembrete a quem segue uma campanha perto do fim e ainda não contribuiu (RF-055), uma vez só por pessoa.
      await rodarERegistrar(
        this.pool,
        this.logger,
        'enviar_lembretes_fim_campanha',
        (n) => `${n} lembrete(s) de fim de campanha na fila.`,
      );
    } catch (erro) {
      this.logger.error(
        `Falha ao encerrar campanhas vencidas: ${mensagemDoErro(erro)}`,
      );
    }
  }
}
