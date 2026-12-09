import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestLimite } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseTransfer } from '../dto/response/pagamento-revisao.response-transfer';
import { PagamentoRevisaoServiceFindAllTransfers } from '../service/pagamento-revisao.service.findall-transfers';

@Controller('pagamento-admin/repasses')
export class PagamentoRevisaoControllerFindAllTransfers {
  constructor(
    private readonly service: PagamentoRevisaoServiceFindAllTransfers,
  ) {}

  // Todos os repasses, só leitura. Exige repasse_visualizar (403 sem ela).
  @Get()
  listar(
    @Query() query: PagamentoRevisaoRequestLimite,
  ): Promise<PagamentoRevisaoResponseTransfer[]> {
    return this.service.executar(query.limite);
  }
}
