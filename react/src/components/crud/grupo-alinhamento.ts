// Tabelas com as mesmas colunas, uma embaixo da outra, passam a alinhar: cada curta fica com a maior largura do
// grupo, o respiro com o menor, e se uma precisou de ações só em ícone, todas ficam assim. Medindo o conteúdo,
// o grupo estabiliza depois de uma rodada.
export interface MembroGrupo {
  // Largura de conteúdo de cada coluna curta (chave da coluna -> px, sem respiro).
  curtas: Map<string, number>;
  // Respiro que esta tabela calculou sozinha; null quando ela não tem linhas (não opina).
  respiro: number | null;
  icone: boolean;
  atualizar: () => void;
}

const grupos = new Map<string, Set<MembroGrupo>>();
const agendados = new Set<MembroGrupo>();

export function entrarNoGrupo(nome: string, membro: MembroGrupo): () => void {
  const grupo = grupos.get(nome) ?? new Set<MembroGrupo>();
  grupo.add(membro);
  grupos.set(nome, grupo);
  return () => {
    grupo.delete(membro);
    agendados.delete(membro);
    if (grupo.size === 0) grupos.delete(nome);
    // Quem fica pode ter ficado maior por causa de quem saiu.
    avisarOutros(nome, membro);
  };
}

export function maiorCurta(nome: string, chave: string, propria: number): number {
  let maior = propria;
  grupos.get(nome)?.forEach((membro) => {
    maior = Math.max(maior, membro.curtas.get(chave) ?? 0);
  });
  return maior;
}

export function menorRespiro(nome: string, proprio: number | null): number | null {
  let menor = proprio;
  grupos.get(nome)?.forEach((membro) => {
    if (membro.respiro !== null) menor = menor === null ? membro.respiro : Math.min(menor, membro.respiro);
  });
  return menor;
}

export function alguemEmIcone(nome: string): boolean {
  return [...(grupos.get(nome) ?? [])].some((membro) => membro.icone);
}

// Pede às outras tabelas do grupo que meçam de novo, no próximo quadro (uma vez por quadro, mesmo com vários avisos).
export function avisarOutros(nome: string, quem: MembroGrupo) {
  grupos.get(nome)?.forEach((membro) => {
    if (membro === quem || agendados.has(membro)) return;
    agendados.add(membro);
    requestAnimationFrame(() => {
      if (!agendados.delete(membro)) return;
      membro.atualizar();
    });
  });
}
