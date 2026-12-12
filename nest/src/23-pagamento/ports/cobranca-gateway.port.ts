import {
  MeioPagamentoGateway,
  ResultadoCobranca,
  ResultadoEstorno,
} from '../dto/resultado-cobranca.dto';
import type { TarifasProvedor } from '../dto/tarifas-provedor.dto';

// Token de injeção - todo consumidor usa @Inject(COBRANCA_GATEWAY) contra a INTERFACE, nunca a classe do adapter.
// Mesmo padrão de PG_POOL e ARMAZENAMENTO_SERVICE.
export const COBRANCA_GATEWAY = 'COBRANCA_GATEWAY';

// Resultado de verificarConexao (Dashboard > Saúde). ambiente 'teste' = o provedor de teste (nada sai do sistema).
export interface VerificacaoGateway {
  ambiente: 'sandbox' | 'producao' | 'teste';
  // Saldo da conta no provedor, quando ele informa (o repasse depende dele); null no de teste.
  saldo: number | null;
}

export interface DestinatarioSplit {
  // Identificador da carteira/conta de destino NO PROVEDOR.
  idCarteira: string;
  percentual?: number;
  valorFixo?: number;
}

export interface CriarCobrancaParams {
  // Mesma chave => mesma cobrança, sem duplicar. Quem chama manda contribuicao.token_sessao (DOCUMENTACAO_BD.md [01-H]).
  chaveIdempotencia: string;
  // Total cobrado de quem apoia: a contribuição + a tarifa estimada.
  valor: number;
  // Parte de `valor` que é a tarifa estimada do provedor (taxa_pagamento da contribuição). O adapter que souber a tarifa
  // real na criação corrige o valor da cobrança para que o líquido cubra a contribuição; `ResultadoCobranca.valor` traz o
  // valor final cobrado.
  tarifaEstimada?: number;
  meioPagamento: MeioPagamentoGateway;
  // Alinhado a campanha.data_fim: nunca sobra PIX pendente depois do prazo.
  expiraEm: Date;
  descricao?: string;
  split?: { destinatarios: DestinatarioSplit[] };
}

// Contrato de cobrança/estorno. Tudo que o sistema sabe de "receber dinheiro" passa por aqui; o adapter do
// provedor (Fake ou Asaas) é o único lugar que conhece o provedor. Erros sempre como
// GatewayPagamentoErro (erro-gateway-pagamento.ts, nesta pasta).
export interface CobrancaGatewayPort {
  // Nome curto do provedor ('fake', 'asaas'): vai para contribuicao.provedor e evento_pagamento.provedor.
  readonly provedor: string;

  criarCobranca(params: CriarCobrancaParams): Promise<ResultadoCobranca>;

  // Estado ATUAL no provedor. O webhook usa isto para nunca confiar só no payload recebido.
  // Com `pagarAte`, a cobrança ainda pendente vem com o que a tela precisa para pagar (QR do Pix, página ou boleto).
  consultarCobranca(
    idCobranca: string,
    pagarAte?: Date,
  ): Promise<ResultadoCobranca>;

  // `valor` omitido = estorno do que ainda resta (integral). `valor` informado = estorno parcial, devolve
  // EXATAMENTE esse valor: é como o tudo-ou-nada devolve a contribuição sem a tarifa de pagamento (paga por cima).
  // `chaveIdempotencia` opcional: repetir a chamada (retry do worker) não pode estornar duas vezes.
  estornar(
    idCobranca: string,
    valor?: number,
    opcoes?: { chaveIdempotencia?: string },
  ): Promise<ResultadoEstorno>;

  // Cancela uma cobrança AINDA ABERTA no provedor (contribuição que expirou ou falhou aqui): impede que alguém pague
  // depois o que o sistema já não contabiliza. Cobrança inexistente => NAO_ENCONTRADO; já paga (ou que o provedor não
  // deixa mais cancelar) => RECUSADO: quem chama trata os dois como "nada mais a cancelar".
  cancelarCobranca(idCobranca: string): Promise<void>;
  // As tarifas que o provedor cobra hoje desta conta (com o desconto, quando valendo), para o sistema mostrar o total
  // certo ANTES de a pessoa pagar (RF-063). null = o provedor não informa (o de teste: os parâmetros ficam como estão).
  consultarTarifas(): Promise<TarifasProvedor | null>;
  // Dashboard > Saúde: fala com o provedor SEM cobrar nada, para saber se a chave e a rede estão boas.
  // Erro sai como GatewayPagamentoErro (NAO_CONFIGURADO = chave recusada; REDE = sem resposta).
  verificarConexao(): Promise<VerificacaoGateway>;
  // SÓ DESENVOLVIMENTO (nunca no Render): paga de mentira uma cobrança aberta, o mesmo que o "Confirmar pagamento" do
  // painel do sandbox do Asaas. O provedor manda o webhook de sempre, e a contribuição é confirmada pelo caminho normal.
  // Opcional: o adapter que não sabe simular (ou está em produção) não implementa ou recusa com RECUSADO.
  simularPagamento?(idCobranca: string): Promise<void>;
}
