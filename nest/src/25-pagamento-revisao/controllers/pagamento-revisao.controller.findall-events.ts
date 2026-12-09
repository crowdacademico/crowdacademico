import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestList } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseEvent } from '../dto/response/pagamento-revisao.response-event';
import { PagamentoRevisaoServiceFindAllEvents } from '../service/pagamento-revisao.service.findall-events';

@Controller('pagamento-admin/revisoes')
export class PagamentoRevisaoControllerFindAllEvents {
  constructor(private readonly service: PagamentoRevisaoServiceFindAllEvents) {}

  // Exige a permissão evento_pagamento_visualizar (conferida no banco; sem ela, 403).
  @Get()
  listar(
    @Query() query: PagamentoRevisaoRequestList,
  ): Promise<PagamentoRevisaoResponseEvent[]> {
    return this.service.executar(query.situacao, query.limite);
  }
}
