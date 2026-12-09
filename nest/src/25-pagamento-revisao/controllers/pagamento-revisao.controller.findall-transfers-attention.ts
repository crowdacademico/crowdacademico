import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestLimite } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseTransferAttention } from '../dto/response/pagamento-revisao.response-transfer-attention';
import { PagamentoRevisaoServiceFindAllTransfersAttention } from '../service/pagamento-revisao.service.findall-transfers-attention';

@Controller('pagamento-admin/repasses')
export class PagamentoRevisaoControllerFindAllTransfersAttention {
  constructor(
    private readonly service: PagamentoRevisaoServiceFindAllTransfersAttention,
  ) {}

  // Exige evento_pagamento_visualizar.
  @Get('atencao')
  listar(
    @Query() query: PagamentoRevisaoRequestLimite,
  ): Promise<PagamentoRevisaoResponseTransferAttention[]> {
    return this.service.executar(query.limite);
  }
}
