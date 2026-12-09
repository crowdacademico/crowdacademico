import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { UsuarioAtual } from '../../commons/auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';
import { SemTransacaoGlobal } from '../../commons/database/sem-transacao-global.decorator';
import { PagamentoRevisaoRequestNote } from '../dto/request/pagamento-revisao.request-note';
import { PagamentoRevisaoServiceMarkTransferPaid } from '../service/pagamento-revisao.service.mark-transfer-paid';

@Controller('pagamento-admin/repasses')
export class PagamentoRevisaoControllerMarkTransferPaid {
  constructor(
    private readonly service: PagamentoRevisaoServiceMarkTransferPaid,
  ) {}

  // Exige pagamento_revisao_resolver. Só repasse em 'erro' e com a transferência confirmada pelo provedor (409 nos
  // outros casos). Sem a transação global: espera o provedor no meio.
  @Post(':idRepasse/marcar-pago')
  @HttpCode(204)
  @SemTransacaoGlobal()
  async marcarPago(
    @Param('idRepasse', ParseIntPipe) idRepasse: number,
    @Body() dto: PagamentoRevisaoRequestNote,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    await this.service.executar(idRepasse, dto.observacao, usuario.idUsuario);
  }
}
