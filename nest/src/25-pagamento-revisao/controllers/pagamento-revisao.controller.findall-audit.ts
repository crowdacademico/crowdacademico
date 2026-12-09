import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestLimite } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseAudit } from '../dto/response/pagamento-revisao.response-audit';
import { PagamentoRevisaoServiceFindAllAudit } from '../service/pagamento-revisao.service.findall-audit';

@Controller('pagamento-admin/auditoria-financeira')
export class PagamentoRevisaoControllerFindAllAudit {
  constructor(private readonly service: PagamentoRevisaoServiceFindAllAudit) {}

  // Exige auditoria_financeira_visualizar (403 sem ela). Só leitura.
  @Get()
  listar(
    @Query() query: PagamentoRevisaoRequestLimite,
  ): Promise<PagamentoRevisaoResponseAudit[]> {
    return this.service.executar(query.limite);
  }
}
