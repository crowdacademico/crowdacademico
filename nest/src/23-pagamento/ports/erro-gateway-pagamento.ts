// Erro único dos adapters: o sistema decide por codigo e recuperavel, nunca pelo texto, e o nome do provedor fica
// dentro do adapter. recuperavel = vale tentar de novo (rede, saldo insuficiente).
export type CodigoErroGateway =
  | 'REDE'
  | 'SALDO_INSUFICIENTE'
  | 'RECUSADO'
  | 'NAO_ENCONTRADO'
  // Nenhum provedor de pagamento configurado neste ambiente (ver GatewayNaoConfiguradoAdapter).
  | 'NAO_CONFIGURADO';

export class GatewayPagamentoErro extends Error {
  constructor(
    readonly codigo: CodigoErroGateway,
    mensagem: string,
    readonly recuperavel: boolean,
    // Só informativo (log/suporte): o status HTTP que o provedor real devolveu, quando faz sentido. Ex.: o Asaas
    // responde 400 para saldo insuficiente em estorno, e o Fake reproduz o mesmo número.
    readonly httpStatusEquivalente?: number,
  ) {
    super(mensagem);
    this.name = 'GatewayPagamentoErro';
  }
}
