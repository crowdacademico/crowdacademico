import { ConfigService } from '@nestjs/config';

// Variáveis do Asaas: o que preencher e onde achar cada valor está em nest/.env.example. Configuração incompleta ou
// de ambiente trocado faz o boot falhar com a lista do que corrigir.

export interface ConfiguracaoAsaas {
  ambiente: 'sandbox' | 'production';
  baseUrl: string;
  apiKey: string;
  webhookToken: string;
  saqueToken: string;
  customerId: string;
  userAgent: string;
  timeoutMs: number;
  paginasBuscaTransferencia: number;
  urlRetorno?: string;
  // Botão "Simular pagamento" (VITE_SIMULAR_PAGAMENTO_ASAAS=true, só no sandbox e só em desenvolvimento).
  simularPagamento?: boolean;
}

const URL_SANDBOX = 'https://api-sandbox.asaas.com/v3';
const URL_PRODUCAO = 'https://api.asaas.com/v3';
const TAMANHO_MINIMO_TOKEN = 32;

// Lê e VALIDA tudo de uma vez. Qualquer problema vira UMA mensagem listando o que corrigir (e nunca imprime o valor de
// nenhuma credencial), e o boot falha alto: configuração de dinheiro errada não pode ser descoberta na primeira venda.
export function lerConfiguracaoAsaas(
  config: Pick<ConfigService, 'get'>,
): ConfiguracaoAsaas {
  const problemas: string[] = [];
  const texto = (chave: string): string | undefined => {
    const valor = config.get<string>(chave)?.trim();
    return valor ? valor : undefined;
  };
  const emProducao = config.get<string>('NODE_ENV') === 'production';

  const ambienteInformado = texto('ASAAS_ENV');
  let ambiente: 'sandbox' | 'production' = 'sandbox';
  if (ambienteInformado === undefined) {
    if (emProducao) {
      problemas.push(
        'ASAAS_ENV é obrigatório em produção: escreva "sandbox" ou "production".',
      );
    }
  } else if (
    ambienteInformado === 'sandbox' ||
    ambienteInformado === 'production'
  ) {
    ambiente = ambienteInformado;
  } else {
    problemas.push('ASAAS_ENV deve ser "sandbox" ou "production".');
  }

  const apiKey = texto('ASAAS_API_KEY');
  if (!apiKey) {
    problemas.push(
      'ASAAS_API_KEY ausente (chave de API: painel do Asaas > Integrações > Chaves de API).',
    );
  } else if (!apiKey.includes('aact_')) {
    problemas.push(
      'ASAAS_API_KEY não parece uma chave do Asaas (deve começar com $aact_). Se ela perdeu o "$", escreva o valor entre aspas simples no .env.',
    );
  } else if (ambiente === 'sandbox' && apiKey.includes('aact_prod_')) {
    problemas.push(
      'ASAAS_API_KEY é de PRODUÇÃO mas ASAAS_ENV é sandbox: as chaves não valem no outro ambiente.',
    );
  } else if (ambiente === 'production' && apiKey.includes('aact_hmlg_')) {
    problemas.push(
      'ASAAS_API_KEY é de SANDBOX mas ASAAS_ENV é production: as chaves não valem no outro ambiente.',
    );
  }

  const webhookToken = texto('ASAAS_WEBHOOK_TOKEN');
  if (!webhookToken || webhookToken.length < TAMANHO_MINIMO_TOKEN) {
    problemas.push(
      `ASAAS_WEBHOOK_TOKEN ausente ou curto (mínimo ${TAMANHO_MINIMO_TOKEN} caracteres; invente um e cole o mesmo no webhook do painel do Asaas).`,
    );
  }
  const saqueToken = texto('ASAAS_SAQUE_TOKEN') ?? webhookToken;
  if (
    texto('ASAAS_SAQUE_TOKEN') !== undefined &&
    (saqueToken?.length ?? 0) < TAMANHO_MINIMO_TOKEN
  ) {
    problemas.push(
      `ASAAS_SAQUE_TOKEN curto (mínimo ${TAMANHO_MINIMO_TOKEN} caracteres).`,
    );
  }

  const customerId = texto('ASAAS_CUSTOMER_ID');
  if (!customerId || !customerId.startsWith('cus_')) {
    problemas.push(
      'ASAAS_CUSTOMER_ID ausente ou inválido (deve começar com cus_; é o cliente genérico criado no painel do Asaas).',
    );
  }

  if (problemas.length > 0) {
    throw new Error(
      `PAYMENT_PROVIDER=asaas com configuração inválida:\n - ${problemas.join('\n - ')}`,
    );
  }

  const numero = (chave: string, padrao: number): number => {
    const valor = Number(texto(chave));
    return Number.isFinite(valor) && valor > 0 ? valor : padrao;
  };

  return {
    ambiente,
    baseUrl: (
      texto('ASAAS_BASE_URL') ??
      (ambiente === 'production' ? URL_PRODUCAO : URL_SANDBOX)
    ).replace(/\/+$/, ''),
    apiKey: apiKey as string,
    webhookToken: webhookToken as string,
    saqueToken: saqueToken as string,
    customerId: customerId as string,
    userAgent: texto('ASAAS_USER_AGENT') ?? 'CrowdAcademico',
    timeoutMs: numero('ASAAS_TIMEOUT_MS', 20_000),
    paginasBuscaTransferencia: Math.trunc(
      numero('ASAAS_BUSCA_TRANSFERENCIA_PAGINAS', 3),
    ),
    urlRetorno: texto('ASAAS_URL_RETORNO'),
    simularPagamento:
      ambiente === 'sandbox' &&
      texto('VITE_SIMULAR_PAGAMENTO_ASAAS') === 'true',
  };
}
