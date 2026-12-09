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
import { PagamentoRevisaoRequestCompleteRefund } from '../dto/request/pagamento-revisao.request-complete-refund';
import { PagamentoRevisaoServiceCompleteRefund } from '../service/pagamento-revisao.service.complete-refund';

@Controller('pagamento-admin/reembolsos-manuais')
export class PagamentoRevisaoControllerCompleteRefund {
  constructor(
    private readonly service: PagamentoRevisaoServiceCompleteRefund,
  ) {}

  // Exige pagamento_revisao_resolver. Registra a devolução feita pelo painel do provedor, só se o provedor a mostrar
  // (409 sem ela); não move dinheiro. Sem a transação global: espera o provedor no meio.
  @Post(':idContribuicao/concluir')
  @HttpCode(204)
  @SemTransacaoGlobal()
  async concluir(
    @Param('idContribuicao', ParseIntPipe) idContribuicao: number,
    @Body() dto: PagamentoRevisaoRequestCompleteRefund,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    await this.service.executar(
      idContribuicao,
      dto.valor,
      dto.observacao,
      usuario.idUsuario,
    );
  }
}
