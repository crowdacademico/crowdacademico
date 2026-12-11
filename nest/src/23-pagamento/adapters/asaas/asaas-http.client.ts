import { GatewayPagamentoErro } from '../../ports/erro-gateway-pagamento';
import { type ConfiguracaoAsaas } from './asaas.config';
import { type AsaasErroCorpo } from './asaas.types';

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface OpcoesRequisicao {
  query?: Record<string, string | number | undefined>;
  corpo?: unknown;
  // Espera menor que a padrão (ASAAS_TIMEOUT_MS) para uma chamada que tem plano B (o QR do Pix no sandbox).
  timeoutMs?: number;
}

// Única saída para a rede do adapter: access_token (o Asaas não usa Bearer), User-Agent e timeout. Todo erro vira
// GatewayPagamentoErro: rede/408/429/5xx = REDE; 401/403 = NAO_CONFIGURADO; 404 = NAO_ENCONTRADO; 400 de saldo =
// SALDO_INSUFICIENTE; 400 do limite Pix noturno = LIMITE_HORARIO; 400 "tente novamente" = REDE; outro 4xx = RECUSADO. REDE, NAO_CONFIGURADO,
// SALDO_INSUFICIENTE e LIMITE_HORARIO são recuperáveis. Nunca registra a chave de API nem o corpo enviado.
export class AsaasHttpClient {
  constructor(
    private readonly config: ConfiguracaoAsaas,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async requisitar<T>(
    metodo: MetodoHttp,
    caminho: string,
    opcoes: OpcoesRequisicao = {},
  ): Promise<T> {
    const url = new URL(this.config.baseUrl + caminho);
    for (const [chave, valor] of Object.entries(opcoes.query ?? {})) {
      if (valor !== undefined) url.searchParams.set(chave, String(valor));
    }

    let resposta: Response;
    try {
      resposta = await this.fetchImpl(url, {
        method: metodo,
        headers: {
          access_token: this.config.apiKey,
          'User-Agent': this.config.userAgent,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        // GET/DELETE sem corpo: o Asaas responde 403 se um GET vier com body.
        body:
          opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
        signal: AbortSignal.timeout(opcoes.timeoutMs ?? this.config.timeoutMs),
      });
    } catch {
      throw new GatewayPagamentoErro(
        'REDE',
        'Não foi possível falar com o provedor de pagamento.',
        true,
      );
    }

    const texto = await resposta.text().catch(() => '');
    let json: unknown = null;
    if (texto) {
      try {
        json = JSON.parse(texto);
      } catch {
        json = null;
      }
    }

    if (!resposta.ok) {
      throw this.traduzirErro(resposta.status, json as AsaasErroCorpo | null);
    }
    return json as T;
  }

  private traduzirErro(
    status: number,
    corpo: AsaasErroCorpo | null,
  ): GatewayPagamentoErro {
    const descricao =
      (corpo?.errors ?? [])
        .map((e) => e.description)
        .filter((d): d is string => !!d)
        .join('; ') || 'sem detalhe';
    const mensagem = `Provedor respondeu ${status}: ${descricao}`;

    if (status === 401 || status === 403) {
      return new GatewayPagamentoErro(
        'NAO_CONFIGURADO',
        `Credenciais recusadas pelo provedor (${status}). Confira ASAAS_API_KEY, o ambiente e a whitelist de IPs.`,
        true,
        status,
      );
    }
    if (status === 404) {
      return new GatewayPagamentoErro(
        'NAO_ENCONTRADO',
        mensagem,
        false,
        status,
      );
    }
    if (status === 408 || status === 429 || status >= 500) {
      return new GatewayPagamentoErro('REDE', mensagem, true, status);
    }
    if (status === 400 && /saldo/i.test(descricao)) {
      return new GatewayPagamentoErro(
        'SALDO_INSUFICIENTE',
        mensagem,
        true,
        status,
      );
    }
    // O próprio provedor diz que é passageiro ("Não foi possível concluir a transação. Tente novamente.").
    if (status === 400 && /tente novamente/i.test(descricao)) {
      return new GatewayPagamentoErro('REDE', mensagem, true, status);
    }
    // Só o noturno: o limite diurno não passa sozinho e precisa de alguém (aumentar o limite no provedor).
    if (status === 400 && /limite.*noturno/i.test(descricao)) {
      return new GatewayPagamentoErro('LIMITE_HORARIO', mensagem, true, status);
    }
    return new GatewayPagamentoErro('RECUSADO', mensagem, false, status);
  }
}
