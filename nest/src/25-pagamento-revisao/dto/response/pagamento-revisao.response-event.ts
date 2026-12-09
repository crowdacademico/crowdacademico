import { type SituacaoRevisao } from '../request/pagamento-revisao.request-list';

// Um aviso do provedor de pagamento na tela Eventos de Pagamento.
export class PagamentoRevisaoResponseEvent {
  idEvento: number;
  provedor: string;
  tipoEvento: string;
  recebidoEm: Date;
  situacao: SituacaoRevisao;
  motivo: string | null;
  revisaoManualEm: Date | null;
  // De onde veio o dinheiro/efeito (preenchido quando o aviso deixou auditoria).
  idContribuicao: number | null;
  idRepasse: number | null;
  // Valor do evento (da auditoria) e para onde o dinheiro andou segundo o provedor: 'entrada' (pagamento recebido),
  // 'saida' (estorno, devolução, transferência concluída) ou null (nada se moveu).
  valor: number | null;
  sentido: 'entrada' | 'saida' | null;
  // Arrecadado ATUAL da campanha da contribuição ou do repasse.
  arrecadado: number | null;
  // Baixa dada por uma pessoa: quando e quem (null quando ninguém deu baixa; nome null se a conta foi excluída).
  resolvidoEm: Date | null;
  idResolvidoPor: number | null;
  nomeResolvidoPor: string | null;
}
