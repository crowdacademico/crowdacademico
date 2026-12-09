// Uma linha da auditoria financeira: cada mudança de dinheiro (contribuição ou repasse), com quem fez.
export class PagamentoRevisaoResponseAudit {
  idAuditoria: number;
  // Uma linha é de UMA contribuição OU de UM repasse (CK_AUDITORIA_FINANCEIRA_ALVO, 01).
  idContribuicao: number | null;
  idRepasse: number | null;
  // O aviso do provedor que causou a mudança; null quando não veio de aviso.
  idEventoPagamento: number | null;
  valor: number;
  meioPagamento: string | null;
  statusAnterior: string | null;
  statusNovo: string;
  // O código do que aconteceu, como o banco grava (ex.: "status_contribuicao: confirmado -> repassado").
  evento: string | null;
  // null = o próprio sistema (tarefa automática ou aviso do provedor).
  idResponsavel: number | null;
  nomeResponsavel: string | null;
  ocorridoEm: Date;
}
