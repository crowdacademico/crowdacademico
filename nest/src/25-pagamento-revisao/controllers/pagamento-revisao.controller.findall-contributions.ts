import { Controller, Get, Query } from '@nestjs/common';
import { PagamentoRevisaoRequestLimite } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseContribution } from '../dto/response/pagamento-revisao.response-contribution';
import { PagamentoRevisaoServiceFindAllContributions } from '../service/pagamento-revisao.service.findall-contributions';

@Controller('pagamento-admin/contribuicoes')
export class PagamentoRevisaoControllerFindAllContributions {
  constructor(
    private readonly service: PagamentoRevisaoServiceFindAllContributions,
  ) {}

  // Exige contribuicao_visualizar_sensivel (403 sem ela). Só leitura.
  @Get()
  listar(
    @Query() query: PagamentoRevisaoRequestLimite,
  ): Promise<PagamentoRevisaoResponseContribution[]> {
    return this.service.executar(query.limite);
  }
}
