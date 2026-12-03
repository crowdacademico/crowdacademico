import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AsaasGatewayAdapter } from './adapters/asaas/asaas-gateway.adapter';
import { lerConfiguracaoAsaas } from './adapters/asaas/asaas.config';
import { FakeGatewayAdapter } from './adapters/fake/fake-gateway.adapter';
import { FakeGatewayPersistencia } from './adapters/fake/fake-gateway.persistencia';
import { GatewayNaoConfiguradoAdapter } from './adapters/nao-configurado/gateway-nao-configurado.adapter';
import { PagamentoControllerWebhook } from './controllers/pagamento.controller.webhook';
import { PagamentoControllerSyncFees } from './controllers/pagamento.controller.sync-fees';
import { PagamentoServiceSyncFees } from './service/pagamento.service.sync-fees';
import { EventoPagamentoService } from './evento-pagamento.service';
import { PagamentoServiceAuthorizeWithdrawal } from './service/pagamento.service.authorize-withdrawal';
import { PagamentoServiceReconcile } from './service/pagamento.service.reconcile';
import { PagamentoServiceRefundPending } from './service/pagamento.service.refund-pending';
import { PagamentoServiceTransferPending } from './service/pagamento.service.transfer-pending';
import { PagamentoServiceWebhook } from './service/pagamento.service.webhook';
import {
  COBRANCA_GATEWAY,
  CobrancaGatewayPort,
} from './ports/cobranca-gateway.port';
import {
  REPASSE_GATEWAY,
  RepasseGatewayPort,
} from './ports/repasse-gateway.port';
import {
  WEBHOOK_VERIFIER,
  WebhookVerifierPort,
} from './ports/webhook-verifier.port';

// Adapter por PAYMENT_PROVIDER (DOCUMENTACAO_FINANCEIRO.md §2.1): ausente em desenvolvimento = fake; ausente em
// produção = sobe com NAO_CONFIGURADO; fake em produção ou asaas mal configurado = o boot falha. Outro gateway é
// uma classe nova com as três portas e um case em criarAdapter. Uma instância só para os três tokens (useExisting).
export const ADAPTER_PAGAMENTO = 'ADAPTER_PAGAMENTO';

export type AdapterPagamento = CobrancaGatewayPort &
  RepasseGatewayPort &
  WebhookVerifierPort;

export function criarAdapter(
  config: Pick<ConfigService, 'get'>,
  logger: Pick<Logger, 'error'> = new Logger('PagamentoModule'),
): AdapterPagamento {
  const emProducao = config.get<string>('NODE_ENV') === 'production';
  const provedor =
    config.get<string>('PAYMENT_PROVIDER') ?? (emProducao ? undefined : 'fake');

  if (provedor === undefined) {
    logger.error(
      'PAYMENT_PROVIDER não definido em produção: pagamentos DESABILITADOS (contribuir responde 503). Defina o provedor (ex.: "asaas") para habilitar.',
    );
    return new GatewayNaoConfiguradoAdapter();
  }
  switch (provedor) {
    case 'fake':
      if (emProducao) {
        throw new Error(
          'PAYMENT_PROVIDER=fake não pode ser usado em produção: o gateway de mentira aceitaria pagamentos que nunca existiram.',
        );
      }
      return new FakeGatewayAdapter();
    case 'asaas':
      return new AsaasGatewayAdapter(lerConfiguracaoAsaas(config));
    default:
      throw new Error(
        `PAYMENT_PROVIDER desconhecido: "${provedor}". Valores aceitos: fake, asaas.`,
      );
  }
}

@Module({
  imports: [ConfigModule],
  controllers: [PagamentoControllerWebhook, PagamentoControllerSyncFees],
  providers: [
    {
      provide: ADAPTER_PAGAMENTO,
      inject: [ConfigService],
      useFactory: criarAdapter,
    },
    { provide: COBRANCA_GATEWAY, useExisting: ADAPTER_PAGAMENTO },
    { provide: REPASSE_GATEWAY, useExisting: ADAPTER_PAGAMENTO },
    { provide: WEBHOOK_VERIFIER, useExisting: ADAPTER_PAGAMENTO },
    // Só age com o provedor de teste: guarda a memória dele num arquivo local, para um reinício não perder cobranças.
    FakeGatewayPersistencia,
    EventoPagamentoService,
    PagamentoServiceWebhook,
    PagamentoServiceSyncFees,
    PagamentoServiceAuthorizeWithdrawal,
    PagamentoServiceRefundPending,
    PagamentoServiceTransferPending,
    PagamentoServiceReconcile,
  ],
  // ADAPTER_PAGAMENTO, o webhook e os workers saem também para a bancada de pagamento do Campo de Testes (T05):
  // ela usa as MESMAS instâncias (o Fake guarda as cobranças na memória dele) e roda os workers na hora.
  exports: [
    COBRANCA_GATEWAY,
    REPASSE_GATEWAY,
    WEBHOOK_VERIFIER,
    EventoPagamentoService,
    ADAPTER_PAGAMENTO,
    PagamentoServiceWebhook,
    PagamentoServiceTransferPending,
    PagamentoServiceRefundPending,
    PagamentoServiceReconcile,
  ],
})
export class PagamentoModule {}
