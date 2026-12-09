import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestLimite } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseRefund } from '../dto/response/pagamento-revisao.response-refund';
import { PagamentoRevisaoServiceFindAllRefunds } from '../service/pagamento-revisao.service.findall-refunds';

@Controller('pagamento-admin/reembolsos-manuais')
export class PagamentoRevisaoControllerFindAllRefunds {
  constructor(
    private readonly service: PagamentoRevisaoServiceFindAllRefunds,
  ) {}

  // Exige evento_pagamento_visualizar.
  @Get()
  listar(
    @Query() query: PagamentoRevisaoRequestLimite,
  ): Promise<PagamentoRevisaoResponseRefund[]> {
    return this.service.executar(query.limite);
  }
}
