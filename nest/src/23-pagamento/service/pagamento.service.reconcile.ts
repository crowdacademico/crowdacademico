import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import {
  INTERVALO_TAREFA_MINUTOS,
  TAREFA_AUTOMATICA,
  cronACada,
  tarefaLigada,
} from '../../commons/agendamento/tarefa-automatica';
import { PG_POOL } from '../../commons/database/database.constants';
import { numeroDoAmbiente } from '../util/pagamento.util.worker';
import { NOME_PROVEDOR_NAO_CONFIGURADO } from '../adapters/nao-configurado/gateway-nao-configurado.adapter';
import { GatewayPagamentoErro } from '../ports/erro-gateway-pagamento';
import { PagamentoServiceWebhook } from './pagamento.service.webhook';
import { type TipoEventoPagamento } from '../dto/evento-pagamento.dto';
import { type StatusCobrancaGateway } from '../dto/resultado-cobranca.dto';
import {
  EventoPagamentoService,
  type StatusAplicavelPorEvento,
} from '../evento-pagamento.service';
import {
  COBRANCA_GATEWAY,
  type CobrancaGatewayPort,
} from '../ports/cobranca-gateway.port';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

interface LinhaReconciliar {
  id: number;
  id_cobranca: string;
}

export interface ResumoReconciliacao {
  orfas: number;
  canceladas: number;
  consultadas: number;
  aplicadas: number;
  semMudanca: number;
  emRevisao: number;
  falhas: number;
  avisosReprocessados: number;
  avisosParaRevisao: number;
}

const LOTE_PADRAO = 50;

// O motivo que o admin lê na revisão manual, pelo tipo do aviso (já traduzido do formato do provedor).
function motivoAvisoSemDono(tipo: TipoEventoPagamento | undefined): string {
  if (tipo === 'repasse_concluido' || tipo === 'repasse_falhou') {
    return 'Aviso de uma transferência que o sistema não pediu (nenhum repasse corresponde). Confira no provedor quem a fez.';
  }
  if (tipo === 'cobranca_confirmada') {
    return 'Dinheiro recebido no provedor sem contribuição correspondente no sistema. Confira no provedor de onde veio e, se for o caso, devolva.';
  }
  return 'Aviso do provedor sem correspondência no sistema depois do prazo de novas tentativas. Confira no provedor.';
}
const LIMITE_EVENTOS_LISTADOS = 200;

// O que o estado REAL de uma cobrança significa para uma contribuição ainda PENDENTE (mesmo mapeamento do webhook,
// pagamento.service.webhook.ts). 'estornada' conta como confirmada: pagou e foi estornada; o estorno aplica o resto.
// 'pendente' no gateway = continua esperando: nada a fazer.
function alvoDoEstadoReal(
  status: StatusCobrancaGateway,
): StatusAplicavelPorEvento | null {
  if (status === 'confirmada' || status === 'estornada') return 'confirmado';
  if (status === 'expirada') return 'expirado';
  return null;
}

// Rede de segurança para webhook perdido (DOCUMENTACAO_FINANCEIRO.md §8.4). A cada ciclo: fecha contribuições sem
// cobrança; reconsulta as pendentes atrasadas e aplica pelo caminho do webhook (evento sintético em
// evento_pagamento); cancela no provedor a cobrança de contribuição já morta; reprocessa os avisos em espera, que
// vão para revisão manual depois de webhook_reprocessar_horas; e loga o estado da caixa. Repasse é do worker dele.
@Injectable()
export class PagamentoServiceReconcile {
  private readonly logger = new Logger(PagamentoServiceReconcile.name);
  private emExecucao = false;

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(COBRANCA_GATEWAY) private readonly gateway: CobrancaGatewayPort,
    private readonly eventos: EventoPagamentoService,
    private readonly webhook: PagamentoServiceWebhook,
    private readonly config: ConfigService,
  ) {}

  // Agendada: só roda com o interruptor ligado (TAREFA_AUTOMATICA.conferencia). "Rodar agora" da T5 chama executar() direto.
  @Cron(cronACada(INTERVALO_TAREFA_MINUTOS.conferencia))
  async aoAgendar(): Promise<void> {
    if (
      await tarefaLigada(this.pool, TAREFA_AUTOMATICA.conferencia, this.logger)
    ) {
      await this.executar();
    }
  }

  async executar(): Promise<void> {
    if (this.emExecucao) return;
    this.emExecucao = true;
    try {
      const resumo = await this.reconciliar();
      if (
        resumo.orfas +
          resumo.consultadas +
          resumo.canceladas +
          resumo.falhas +
          resumo.avisosReprocessados +
          resumo.avisosParaRevisao >
          0 ||
        resumo.emRevisao > 0
      ) {
        this.logger.log(
          `Reconciliação: ${resumo.orfas} órfã(s) encerrada(s), ${resumo.canceladas} cobrança(s) cancelada(s) no provedor, ${resumo.consultadas} cobrança(s) reconsultada(s) ` +
            `(${resumo.aplicadas} aplicada(s), ${resumo.semMudanca} sem mudança, ${resumo.emRevisao} em revisão, ${resumo.falhas} falha(s)); ` +
            `${resumo.avisosReprocessados} aviso(s) da caixa tentado(s) de novo, ${resumo.avisosParaRevisao} mandado(s) para revisão manual.`,
        );
      }
    } catch (erro) {
      this.logger.error(`Falha na reconciliação: ${mensagemDoErro(erro)}`);
    } finally {
      this.emExecucao = false;
    }
  }

  async reconciliar(): Promise<ResumoReconciliacao> {
    const resumo: ResumoReconciliacao = {
      orfas: 0,
      canceladas: 0,
      consultadas: 0,
      aplicadas: 0,
      semMudanca: 0,
      emRevisao: 0,
      falhas: 0,
      avisosReprocessados: 0,
      avisosParaRevisao: 0,
    };

    resumo.orfas = await this.encerrarOrfas();

    // Sem provedor configurado não há o que perguntar (e nenhuma contribuição pertence a ele).
    if (this.gateway.provedor !== NOME_PROVEDOR_NAO_CONFIGURADO) {
      const lote = this.numero('RECONCILIACAO_LOTE', LOTE_PADRAO);
      const fila = await this.pool.query<LinhaReconciliar>(
        'SELECT * FROM public.reservar_contribuicoes_para_reconciliar($1::varchar, $2::int)',
        [this.gateway.provedor, lote],
      );
      for (const item of fila.rows) {
        try {
          await this.reconciliarUma(item, resumo);
        } catch (erro) {
          resumo.falhas++;
          this.logger.warn(
            `Reconciliação da contribuição ${item.id} falhou: ${
              erro instanceof GatewayPagamentoErro
                ? erro.codigo
                : mensagemDoErro(erro)
            }`,
          );
        }
      }
      resumo.canceladas = await this.cancelarCobrancasEncerradas();
      await this.reprocessarCaixa(resumo);
    }

    await this.registrarEstadoDaCaixa(resumo);
    return resumo;
  }

  private async cancelarCobrancasEncerradas(): Promise<number> {
    const lote = this.numero('RECONCILIACAO_LOTE', LOTE_PADRAO);
    const fila = await this.pool.query<LinhaReconciliar>(
      'SELECT * FROM public.reservar_cobrancas_para_cancelar($1::varchar, $2::int)',
      [this.gateway.provedor, lote],
    );
    let canceladas = 0;
    for (const item of fila.rows) {
      try {
        await this.gateway.cancelarCobranca(item.id_cobranca);
      } catch (erro) {
        // Definitivo (inexistente, já paga, recusada): não há mais o que cancelar. Transitório (rede, credencial): fica
        // reservada e volta à fila depois do intervalo configurado.
        const definitivo =
          erro instanceof GatewayPagamentoErro && !erro.recuperavel;
        if (!definitivo) {
          this.logger.warn(
            `Cancelamento da cobrança da contribuição ${item.id} adiado: ${
              erro instanceof GatewayPagamentoErro
                ? erro.codigo
                : 'erro inesperado'
            }.`,
          );
          continue;
        }
      }
      try {
        await this.pool.query(
          'SELECT public.marcar_cobranca_cancelada($1::int)',
          [item.id],
        );
        canceladas++;
      } catch (erro) {
        this.logger.warn(
          `Não foi possível marcar a cobrança da contribuição ${item.id} como cancelada: ${mensagemDoErro(
            erro,
          )}`,
        );
      }
    }
    return canceladas;
  }

  private async encerrarOrfas(): Promise<number> {
    const orfas = await this.pool.query<{ id: number }>(
      'SELECT id FROM public.encerrar_contribuicoes_orfas()',
    );
    if (orfas.rows.length > 0) {
      // Pode existir cobrança solta no gateway: vence sozinha, e o suporte a acha pelos ids abaixo.
      this.logger.warn(
        `Contribuição(ões) órfã(s) encerrada(s) com erro (sem cobrança vinculada): ${orfas.rows
          .map((linha) => linha.id)
          .join(', ')}.`,
      );
    }
    return orfas.rows.length;
  }

  private async reconciliarUma(
    item: LinhaReconciliar,
    resumo: ResumoReconciliacao,
  ): Promise<void> {
    const real = await this.gateway.consultarCobranca(item.id_cobranca);
    resumo.consultadas++;
    const alvo = alvoDoEstadoReal(real.status);
    if (!alvo) return;
    // Cartão já confirmado cujo dinheiro o provedor liberou (o aviso pode ter se perdido): id próprio, senão o evento da
    // confirmação, já processado, faria pular a liberação.
    const liberado = alvo === 'confirmado' && real.dinheiroLiberado === true;

    const registro = await this.eventos.registrar({
      provedor: this.gateway.provedor,
      idEventoExterno: `reconciliacao:${item.id_cobranca}:${alvo}${liberado ? ':liberado' : ''}`,
      tipoEvento:
        alvo === 'confirmado' ? 'cobranca_confirmada' : 'cobranca_expirada',
      tipoEventoOriginal: 'RECONCILIACAO',
      idCobranca: item.id_cobranca,
      payload: { origem: 'reconciliacao', statusReal: real.status },
    });
    if (registro.processado || registro.emRevisao) {
      resumo.semMudanca++;
      return;
    }

    const resultado = await this.eventos.aplicar(
      registro.idEvento,
      this.gateway.provedor,
      item.id_cobranca,
      alvo,
      undefined,
      liberado,
    );
    if (resultado === 'revisao_manual') {
      resumo.emRevisao++;
      this.logger.error(
        `Reconciliação da contribuição ${item.id}: gateway diz "${real.status}" mas o sistema não aplicou; em revisão manual (evento ${registro.idEvento}).`,
      );
    } else if (resultado === 'aplicado') {
      resumo.aplicadas++;
    } else {
      resumo.semMudanca++;
    }
  }

  // Passo 3. Um aviso com problema não para os outros; erro transitório (banco ou provedor fora do ar) fica para o
  // próximo ciclo.
  private async reprocessarCaixa(resumo: ResumoReconciliacao): Promise<void> {
    const lote = this.numero('RECONCILIACAO_LOTE', LOTE_PADRAO);
    const avisos = await this.eventos.paraReprocessar(
      this.gateway.provedor,
      lote,
    );
    for (const aviso of avisos) {
      try {
        if (aviso.vencido) {
          if (
            await this.eventos.mandarParaRevisao(
              aviso.idEvento,
              motivoAvisoSemDono(this.webhook.tipoDoAviso(aviso.payload)),
            )
          ) {
            resumo.avisosParaRevisao++;
            this.logger.warn(
              `Evento ${aviso.idEvento} (${aviso.tipoEvento}): sem correspondência no sistema depois do prazo; em revisão manual.`,
            );
          }
          continue;
        }
        resumo.avisosReprocessados++;
        await this.webhook.reprocessar(aviso.idEvento, aviso.payload);
      } catch (erro) {
        this.logger.warn(
          `Nova tentativa do evento ${aviso.idEvento} falhou: ${mensagemDoErro(
            erro,
          )}`,
        );
      }
    }
  }

  // D5: a caixa de webhooks que não terminou, separada em "vale tentar de novo" e "em revisão manual". Só leitura e log.
  private async registrarEstadoDaCaixa(
    resumo: ResumoReconciliacao,
  ): Promise<void> {
    const pendentes = await this.eventos.listarNaoProcessados(
      LIMITE_EVENTOS_LISTADOS,
    );
    const revisao = pendentes.filter(
      (evento) => evento.situacao === 'em_revisao_manual',
    ).length;
    resumo.emRevisao = Math.max(resumo.emRevisao, revisao);
    if (pendentes.length > 0) {
      this.logger.warn(
        `Caixa de webhooks: ${pendentes.length - revisao} para tentar de novo, ${revisao} em revisão manual.`,
      );
    }
  }

  private numero(chave: string, padrao: number): number {
    return numeroDoAmbiente(this.config, chave, padrao);
  }
}
