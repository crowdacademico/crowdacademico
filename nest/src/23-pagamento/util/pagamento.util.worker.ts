import type { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { pilhaDoErro } from '../../commons/logging/mensagem-do-erro.util';
import { GatewayPagamentoErro } from '../ports/erro-gateway-pagamento';

// Peças comuns dos workers de dinheiro (repasse, estorno e conferência).

// O que o worker grava quando o provedor falha: o texto e se vale tentar de novo.
export interface FalhaGateway {
  mensagem: string;
  recuperavel: boolean;
}

class TimeoutGateway extends Error {}

// Ajuste do worker vindo do ambiente (tamanho do lote, timeout); ausente ou inválido, vale o padrão.
export function numeroDoAmbiente(
  config: ConfigService,
  chave: string,
  padrao: number,
): number {
  const valor = Number(config.get<string>(chave));
  return Number.isFinite(valor) && valor > 0 ? valor : padrao;
}

// A chamada ao provedor com prazo: sem resposta em `ms`, falha como rede (ver falhaDoGateway).
export function comTimeout<T>(promessa: Promise<T>, ms: number): Promise<T> {
  let relogio: NodeJS.Timeout | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new TimeoutGateway()), ms);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}

// O erro de uma chamada ao provedor como falha a gravar. Erro fora do contrato do gateway conta como tentativa
// recuperável, mas vai para o log com a pilha.
export function falhaDoGateway(
  erro: unknown,
  logger: Logger,
  contexto: string,
  mensagemInesperada: string,
): FalhaGateway {
  if (erro instanceof GatewayPagamentoErro) {
    return {
      mensagem: `${erro.codigo}: ${erro.message}`,
      recuperavel: erro.recuperavel,
    };
  }
  if (erro instanceof TimeoutGateway) {
    return {
      mensagem: 'REDE: o provedor não respondeu a tempo.',
      recuperavel: true,
    };
  }
  logger.error(contexto, pilhaDoErro(erro));
  return { mensagem: mensagemInesperada, recuperavel: true };
}
