import { GatewayPagamentoErro } from '../../ports/erro-gateway-pagamento';
import { type AsaasPayment } from './asaas.types';

// Página de pagamento do Asaas (invoiceUrl). No cartão, quem apoia digita os dados lá, e o número nunca passa pelo
// sistema; o Asaas libera o dinheiro cerca de 30 dias depois. No Pix, é alternativa ao QR do modal Apoiar.
export function linkPagamentoAsaas(pagamento: AsaasPayment): string {
  if (!pagamento.invoiceUrl) {
    throw new GatewayPagamentoErro(
      'REDE',
      'O provedor não devolveu a página de pagamento.',
      true,
      502,
    );
  }
  return pagamento.invoiceUrl;
}
