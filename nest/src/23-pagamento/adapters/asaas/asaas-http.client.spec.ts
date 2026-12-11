import { GatewayPagamentoErro } from '../../ports/erro-gateway-pagamento';
import type { ConfiguracaoAsaas } from './asaas.config';
import { AsaasHttpClient } from './asaas-http.client';

// Classificação dos erros do Asaas (recuperável = o sistema tenta de novo sozinho). Fetch falso: nada sai para a rede.
const CONFIG: ConfiguracaoAsaas = {
  ambiente: 'sandbox',
  baseUrl: 'https://asaas.invalido/v3',
  apiKey: 'chave',
  webhookToken: 'w'.repeat(32),
  saqueToken: 's'.repeat(32),
  customerId: 'cus_1',
  userAgent: 'teste',
  timeoutMs: 1000,
  paginasBuscaTransferencia: 1,
};

const respondendo = (status: number, descricao: string) =>
  new AsaasHttpClient(CONFIG, () =>
    Promise.resolve(
      new Response(JSON.stringify({ errors: [{ description: descricao }] }), {
        status,
      }),
    ),
  );

async function erroDe(status: number, descricao: string) {
  try {
    await respondendo(status, descricao).requisitar('POST', '/transfers');
  } catch (erro) {
    return erro as GatewayPagamentoErro;
  }
  throw new Error('era para falhar');
}

describe('AsaasHttpClient: classificação dos erros', () => {
  it('limite Pix noturno é passageiro (tenta de novo de manhã)', async () => {
    const erro = await erroDe(
      400,
      'Restam R$ 0,00 do seu limite Pix noturno e o valor informado excede seu limite atual.',
    );
    expect(erro.codigo).toBe('LIMITE_HORARIO');
    expect(erro.recuperavel).toBe(true);
  });

  it('saldo insuficiente continua passageiro', async () => {
    const erro = await erroDe(400, 'Saldo insuficiente para a transferência.');
    expect(erro.codigo).toBe('SALDO_INSUFICIENTE');
    expect(erro.recuperavel).toBe(true);
  });

  it('400 em que o provedor pede "tente novamente" é passageiro', async () => {
    const erro = await erroDe(
      400,
      'Não foi possível concluir a transação. Tente novamente.',
    );
    expect(erro.codigo).toBe('REDE');
    expect(erro.recuperavel).toBe(true);
  });

  it('outro limite (não noturno) continua recusa definitiva', async () => {
    const erro = await erroDe(
      400,
      'O valor informado excede seu limite Pix diurno.',
    );
    expect(erro.codigo).toBe('RECUSADO');
    expect(erro.recuperavel).toBe(false);
  });

  it('recusa comum continua definitiva', async () => {
    const erro = await erroDe(400, 'Pagamento rejeitado pelo PSP do recebedor');
    expect(erro.codigo).toBe('RECUSADO');
    expect(erro.recuperavel).toBe(false);
  });
});
