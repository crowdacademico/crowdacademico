import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { PagamentoRevisaoRequestNote } from '../dto/request/pagamento-revisao.request-note';
import { PagamentoRevisaoServiceResolveEvent } from '../service/pagamento-revisao.service.resolve-event';

@Controller('pagamento-admin/revisoes')
export class PagamentoRevisaoControllerResolveEvent {
  constructor(private readonly service: PagamentoRevisaoServiceResolveEvent) {}

  // Exige pagamento_revisao_resolver. Só evento ainda não processado: em revisão manual ou em "tentar de novo" (409 nos
  // outros casos).
  @Post(':idEvento/resolver')
  @HttpCode(204)
  async resolver(
    @Param('idEvento', ParseIntPipe) idEvento: number,
    @Body() dto: PagamentoRevisaoRequestNote,
  ): Promise<void> {
    await this.service.executar(idEvento, dto.observacao);
  }
}
