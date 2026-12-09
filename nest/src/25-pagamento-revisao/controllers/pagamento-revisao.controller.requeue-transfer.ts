import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { PagamentoRevisaoRequestNote } from '../dto/request/pagamento-revisao.request-note';
import { PagamentoRevisaoServiceRequeueTransfer } from '../service/pagamento-revisao.service.requeue-transfer';

@Controller('pagamento-admin/repasses')
export class PagamentoRevisaoControllerRequeueTransfer {
  constructor(
    private readonly service: PagamentoRevisaoServiceRequeueTransfer,
  ) {}

  // Exige pagamento_revisao_resolver. Só repasse em 'erro' (409 nos outros casos).
  @Post(':idRepasse/reenfileirar')
  @HttpCode(204)
  async reenfileirar(
    @Param('idRepasse', ParseIntPipe) idRepasse: number,
    @Body() dto: PagamentoRevisaoRequestNote,
  ): Promise<void> {
    await this.service.executar(idRepasse, dto.observacao);
  }
}
