import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { executarTransacaoCurta } from '../../commons/database/transacao-curta.util';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';
import {
  COBRANCA_GATEWAY,
  type CobrancaGatewayPort,
} from '../../23-pagamento/ports/cobranca-gateway.port';
import { GatewayPagamentoErro } from '../../23-pagamento/ports/erro-gateway-pagamento';
import { pilhaDoErro } from '../../commons/logging/mensagem-do-erro.util';

interface LinhaContribuicao {
  status: string;
  meio_pagamento: string;
  provedor: string;
  id_transacao_api: string | null;
}

const MENSAGEM_SO_TESTE =
  'Simular pagamento só existe no ambiente de testes do provedor de pagamento.';

// Só em desenvolvimento (VITE_SIMULAR_PAGAMENTO_ASAAS=true): pede ao sandbox do Asaas que confirme o Pix, e o
// webhook de sempre confirma no banco. Contribuição de outra pessoa dá 404 (RLS).
@Injectable()
export class ContribuicaoServiceSimulatePayment {
  private readonly logger = new Logger(ContribuicaoServiceSimulatePayment.name);

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(COBRANCA_GATEWAY) private readonly gateway: CobrancaGatewayPort,
  ) {}

  async executar(
    idContribuicao: number,
    usuario: UsuarioAutenticado | undefined,
    tokenSessao: string | undefined,
  ): Promise<void> {
    if (!this.gateway.simularPagamento) {
      throw new NotFoundException(MENSAGEM_SO_TESTE);
    }
    const linha = await executarTransacaoCurta<LinhaContribuicao | undefined>(
      this.pool,
      { idUsuario: usuario?.idUsuario, tokenSessao },
      async (client) => {
        const resultado = await client.query<LinhaContribuicao>(
          `SELECT status, meio_pagamento, provedor, id_transacao_api
           FROM contribuicao WHERE id_contribuicao = $1`,
          [idContribuicao],
        );
        return resultado.rows[0];
      },
    );
    if (!linha) {
      throw new NotFoundException('Contribuição não encontrada.');
    }
    if (
      linha.status !== 'pendente' ||
      !linha.id_transacao_api ||
      linha.provedor !== this.gateway.provedor
    ) {
      throw new ConflictException(
        'Esta contribuição não está aguardando pagamento.',
      );
    }

    try {
      await this.gateway.simularPagamento(linha.id_transacao_api);
    } catch (erro) {
      if (erro instanceof GatewayPagamentoErro) {
        this.logger.warn(
          `Simular pagamento da contribuição ${idContribuicao} falhou: ${erro.codigo} - ${erro.message}`,
        );
      } else {
        this.logger.error(
          `Erro inesperado ao simular pagamento da contribuição ${idContribuicao}`,
          pilhaDoErro(erro),
        );
      }
      throw new BadGatewayException(
        'O provedor de pagamento não aceitou simular este pagamento. Use o "Confirmar pagamento" do painel dele.',
      );
    }
  }
}
