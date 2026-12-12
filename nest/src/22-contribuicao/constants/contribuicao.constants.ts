// Meios aceitos por POST /contribuicao: Pix, cartão de crédito e boleto (o enum do banco tem também o débito, sem fluxo,
// recusado na validação, 400). Cartão e boleto ainda passam pelas regras do banco: só campanha flexível (90007); o cartão
// tem faixa de valor (90037/90038) e pode ser desligado (91052); o boleto nasce desligado (91053).
export const MEIOS_PAGAMENTO_ACEITOS = [
  'pix',
  'cartao_credito',
  'boleto',
] as const;
export type MeioPagamentoAceito = (typeof MEIOS_PAGAMENTO_ACEITOS)[number];

// Maior valor que cabe em contribuicao.valor (DECIMAL(10,2)).
export const VALOR_MAXIMO_CONTRIBUICAO = 99_999_999.99;

// Validade padrão do PIX em horas, usada só se configuracoes.pix_validade_horas vier ausente/inválida (mesmo padrão
// de config_numero('pix_validade_horas', 24) no banco).
export const VALIDADE_PIX_PADRAO_HORAS = 24;

// Quando o Pix deixa de ser pagável no gateway: igual ao vencimento no banco (criado_em + pix_validade_horas), senão
// o gateway aceitaria um pagamento já expirado. Campanha com prazo nunca passa de data_fim.
export function calcularExpiracaoPix(
  dataFim: Date | null,
  validadeHoras: number,
  agora: Date = new Date(),
): Date {
  const horas =
    Number.isFinite(validadeHoras) && validadeHoras > 0
      ? validadeHoras
      : VALIDADE_PIX_PADRAO_HORAS;
  const porValidade = new Date(agora.getTime() + horas * 60 * 60 * 1000);
  return dataFim && dataFim.getTime() < porValidade.getTime()
    ? dataFim
    : porValidade;
}

export const MENSAGEM_CAMPANHA_NAO_ENCONTRADA = 'Campanha não encontrada.';
// RF-041: campanha flexível só aceita apoio de quem confirmou ciência do modelo.
export const MENSAGEM_CIENCIA_MODELO_FLEXIVEL =
  'Confirme que entendeu como funciona a campanha flexível antes de apoiar.';
export const MENSAGEM_PAGAMENTO_INDISPONIVEL =
  'O pagamento está temporariamente indisponível. Tente novamente mais tarde.';
export const MENSAGEM_COBRANCA_FALHOU =
  'Não foi possível gerar a cobrança agora. Tente novamente em instantes.';
export const MENSAGEM_NAO_AGUARDA_PAGAMENTO =
  'Esta contribuição não está mais aguardando pagamento. Atualize a página para ver a situação.';
export const MENSAGEM_PAGAMENTO_NAO_REABERTO =
  'Não foi possível abrir este pagamento agora. Tente de novo em instantes ou faça um novo apoio; o pagamento antigo vence sozinho.';
export const MENSAGEM_COBRANCA_RECUSADA =
  'O provedor de pagamento recusou a cobrança.';
