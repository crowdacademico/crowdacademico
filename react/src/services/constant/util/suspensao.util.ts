// Data até quando a suspensão vale, ou null se não há suspensão em vigor (nunca houve, já venceu ou foi revogada). Vale
// para as três suspensões: a da conta, a do poder de pesquisador e a de um papel.
export function suspensaoVigente(suspensao: { suspensoAte: string | null } | null | undefined): string | null {
  return suspensao?.suspensoAte && new Date(suspensao.suspensoAte) > new Date() ? suspensao.suspensoAte : null;
}
