// Métricas do RF-092. E-mails na fila e com falha só contam para quem vê os e-mails do sistema (para os outros, 0).
// campanhasParaRevisaoScore é só um sinal, nunca bloqueia (DOCUMENTACAO_BD.md [05-I-1]).
export interface DashboardResponseSummary {
  totalUsuarios: number;
  totalPesquisadores: number;
  totalPapeis: number;
  totalPermissoes: number;
  totalConfiguracoes: number;
  totalCampanhas: number;
  // Pessoas (contas distintas) com atividade recente, não sessões: o nome do campo ficou o de antes porque o React
  // já o lê. Ver contar_metricas_dashboard() (03, [03-M]).
  sessoesAtivas: number;
  notificacoesPendentes: number;
  notificacoesComFalha: number;
  campanhasAtivas: number;
  campanhasSucesso: number;
  campanhasNaoAtingida: number;
  campanhasAguardandoAprovacao: number;
  valorTotalArrecadado: number;
  denunciasPendentes: number;
  campanhasParaRevisaoScore: number;
  // Eventos de pagamento em revisão manual e pedidos de encerramento esperando decisão (RLS: 0 sem a permissão).
  eventosPagamentoEmRevisao: number;
  encerramentosPendentes: number;
}
