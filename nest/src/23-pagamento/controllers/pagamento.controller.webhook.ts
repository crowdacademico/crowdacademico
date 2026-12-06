import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Publico } from '../../commons/auth/publico.decorator';
import { SemTransacaoGlobal } from '../../commons/database/sem-transacao-global.decorator';
import type { CabecalhosHttp } from '../ports/webhook-verifier.port';
import { PagamentoServiceAuthorizeWithdrawal } from '../service/pagamento.service.authorize-withdrawal';
import {
  PagamentoServiceWebhook,
  type RespostaWebhook,
} from '../service/pagamento.service.webhook';

@Controller('pagamento/webhook')
export class PagamentoControllerWebhook {
  constructor(
    private readonly service: PagamentoServiceWebhook,
    private readonly saque: PagamentoServiceAuthorizeWithdrawal,
  ) {}

  // @Publico(): quem chama é o gateway; a autenticidade é conferida no service antes de tocar no banco.
  // @SemTransacaoGlobal(): o service reconsulta o gateway no meio. Sem @Throttle: as rajadas são legítimas.
  // @HttpCode(200): o Asaas só dá o evento por entregue com 200 exato. Provedor diferente do configurado dá 404.
  @Post(':provedor')
  @HttpCode(200)
  @Publico()
  @SemTransacaoGlobal()
  receber(
    @Param('provedor') provedor: string,
    @Headers() cabecalhos: CabecalhosHttp,
    @Body() corpo: unknown,
  ): Promise<RespostaWebhook> {
    return this.service.receber(provedor, cabecalhos, corpo);
  }

  // Autorização de saque: o provedor pergunta, antes de executar cada transferência, se ela é legítima. Mesma ideia da
  // rota acima (@Publico, sem transação global, verificação de autenticidade antes de tocar no banco), com token PRÓPRIO.
  // A resposta é o corpo que o provedor espera (aprovado/recusado), com HTTP 200.
  @Post(':provedor/autorizacao-saque')
  @HttpCode(200)
  @Publico()
  @SemTransacaoGlobal()
  autorizarSaque(
    @Param('provedor') provedor: string,
    @Headers() cabecalhos: CabecalhosHttp,
    @Body() corpo: unknown,
  ): Promise<unknown> {
    return this.saque.autorizar(provedor, cabecalhos, corpo);
  }
}
