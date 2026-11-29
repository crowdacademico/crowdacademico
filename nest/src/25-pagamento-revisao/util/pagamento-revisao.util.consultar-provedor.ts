import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { GatewayPagamentoErro } from '../../23-pagamento/ports/erro-gateway-pagamento';

// A consulta ao provedor antes de dar baixa (devolução registrada, repasse marcado como pago). O provedor não acha o
// item: 409 com o motivo, não dá para confirmar. Provedor fora do ar: 503, tentar de novo.
export async function consultarNoProvedor<T>(
  consulta: Promise<T>,
  mensagemNaoEncontrado: string,
): Promise<T> {
  try {
    return await consulta;
  } catch (erro) {
    if (
      erro instanceof GatewayPagamentoErro &&
      erro.codigo === 'NAO_ENCONTRADO'
    ) {
      throw new ConflictException(mensagemNaoEncontrado);
    }
    throw new ServiceUnavailableException(
      'Não foi possível consultar o provedor de pagamento agora. Tente de novo em instantes.',
    );
  }
}
