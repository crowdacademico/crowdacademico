// Situação em palavras: visível, ou excluída mantendo o registro, pela moderação ou pelo próprio dono ("por você" na
// tela dele, "pelo pesquisador" nas outras).
export function rotuloSituacaoAtualizacao(
  atualizacao: { ativo: boolean; ocultadaModeracao: boolean },
  doDono = false,
): string {
  if (atualizacao.ativo) return 'Visível';
  if (atualizacao.ocultadaModeracao) return 'Excluída pela moderação';
  return doDono ? 'Excluída por você' : 'Excluída pelo pesquisador';
}

// Por que o Alterar de uma atualização fica apagado (21-11-2026; o banco recusa com 91064, fn_atualizacao_trava_edicao).
// `campanhaAceita`: a campanha está ativa, com sucesso ou não atingida (STATUS_ACEITA_ATUALIZACAO).
export function motivoAtualizacaoNaoEditavel(atualizacao: { ocultadaModeracao: boolean }, campanhaAceita: boolean): string | undefined {
  if (atualizacao.ocultadaModeracao) return 'Excluída pela moderação: não pode ser alterada.';
  if (!campanhaAceita) return 'Campanha encerrada: as atualizações dela não podem mais ser alteradas.';
  return undefined;
}

// Motivo da exclusão pela moderação (Estúdio e Consultar). Excluídas antes de 21-11-2026 não têm motivo gravado (a
// moderação ainda não escrevia).
export function textoMotivoModeracao(atualizacao: { motivoModeracao: string | null }): string {
  return atualizacao.motivoModeracao ?? 'A moderação não registrou o motivo (exclusão anterior a 21/11/2026).';
}

// Cor da pílula da situação (tabela de atualizações e Consultar): visível, excluída pela moderação ou pelo dono.
export function classeBadgeSituacaoAtualizacao(atualizacao: { ativo: boolean; ocultadaModeracao: boolean }): string {
  return 'badge ' + (atualizacao.ativo ? 'badge-sucesso' : atualizacao.ocultadaModeracao ? 'badge-erro' : 'badge-neutro');
}
