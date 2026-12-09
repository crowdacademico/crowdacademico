import { Module } from '@nestjs/common';
import { PagamentoModule } from '../23-pagamento/pagamento.module';
import { PagamentoRevisaoControllerCompleteRefund } from './controllers/pagamento-revisao.controller.complete-refund';
import { PagamentoRevisaoControllerFindAllAudit } from './controllers/pagamento-revisao.controller.findall-audit';
import { PagamentoRevisaoControllerFindAllContributions } from './controllers/pagamento-revisao.controller.findall-contributions';
import { PagamentoRevisaoControllerFindAllEvents } from './controllers/pagamento-revisao.controller.findall-events';
import { PagamentoRevisaoControllerFindAllRefunds } from './controllers/pagamento-revisao.controller.findall-refunds';
import { PagamentoRevisaoControllerFindAllTransfers } from './controllers/pagamento-revisao.controller.findall-transfers';
import { PagamentoRevisaoControllerFindAllTransfersAttention } from './controllers/pagamento-revisao.controller.findall-transfers-attention';
import { PagamentoRevisaoControllerMarkTransferPaid } from './controllers/pagamento-revisao.controller.mark-transfer-paid';
import { PagamentoRevisaoControllerRequeueTransfer } from './controllers/pagamento-revisao.controller.requeue-transfer';
import { PagamentoRevisaoControllerResolveEvent } from './controllers/pagamento-revisao.controller.resolve-event';
import { PagamentoRevisaoServiceCompleteRefund } from './service/pagamento-revisao.service.complete-refund';
import { PagamentoRevisaoServiceFindAllAudit } from './service/pagamento-revisao.service.findall-audit';
import { PagamentoRevisaoServiceFindAllContributions } from './service/pagamento-revisao.service.findall-contributions';
import { PagamentoRevisaoServiceFindAllEvents } from './service/pagamento-revisao.service.findall-events';
import { PagamentoRevisaoServiceFindAllRefunds } from './service/pagamento-revisao.service.findall-refunds';
import { PagamentoRevisaoServiceFindAllTransfers } from './service/pagamento-revisao.service.findall-transfers';
import { PagamentoRevisaoServiceFindAllTransfersAttention } from './service/pagamento-revisao.service.findall-transfers-attention';
import { PagamentoRevisaoServiceMarkTransferPaid } from './service/pagamento-revisao.service.mark-transfer-paid';
import { PagamentoRevisaoServiceRequeueTransfer } from './service/pagamento-revisao.service.requeue-transfer';
import { PagamentoRevisaoServiceResolveEvent } from './service/pagamento-revisao.service.resolve-event';

// Painel de revisão manual de pagamentos (só estrutura de API; a tela é do front). Autorização por PERMISSÃO, sempre
// perguntada ao banco (tem_permissao), como no resto do projeto: não há guard de papel aqui. Cinco assuntos (eventos
// do provedor, reembolsos manuais, repasses, contribuições e auditoria financeira), uma ação por arquivo.
@Module({
  // PagamentoModule: o "Marcar como pago" e o "Concluir reembolso" consultam o provedor antes de aceitar.
  imports: [PagamentoModule],
  controllers: [
    PagamentoRevisaoControllerFindAllEvents,
    PagamentoRevisaoControllerResolveEvent,
    PagamentoRevisaoControllerFindAllRefunds,
    PagamentoRevisaoControllerCompleteRefund,
    PagamentoRevisaoControllerFindAllTransfersAttention,
    PagamentoRevisaoControllerFindAllTransfers,
    PagamentoRevisaoControllerRequeueTransfer,
    PagamentoRevisaoControllerMarkTransferPaid,
    PagamentoRevisaoControllerFindAllContributions,
    PagamentoRevisaoControllerFindAllAudit,
  ],
  providers: [
    PagamentoRevisaoServiceFindAllEvents,
    PagamentoRevisaoServiceResolveEvent,
    PagamentoRevisaoServiceFindAllRefunds,
    PagamentoRevisaoServiceCompleteRefund,
    PagamentoRevisaoServiceFindAllTransfersAttention,
    PagamentoRevisaoServiceFindAllTransfers,
    PagamentoRevisaoServiceRequeueTransfer,
    PagamentoRevisaoServiceMarkTransferPaid,
    PagamentoRevisaoServiceFindAllContributions,
    PagamentoRevisaoServiceFindAllAudit,
  ],
})
export class PagamentoRevisaoModule {}
