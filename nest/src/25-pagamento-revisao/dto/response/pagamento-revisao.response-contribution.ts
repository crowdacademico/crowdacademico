// Uma contribuição na lista do painel, com a situação do repasse em que entrou.
export class PagamentoRevisaoResponseContribution {
  idContribuicao: number;
  idCampanha: number;
  tituloCampanha: string;
  // null = contribuição sem conta (ou conta excluída depois).
  idApoiador: number | null;
  nomeApoiador: string | null;
  // Escondida do público; quem tem a permissão vê o nome mesmo assim.
  anonima: boolean;
  valor: number;
  meioPagamento: string;
  status: string;
  criadoEm: Date;
  // null = ainda não entrou em repasse (só contribuição paga de campanha encerrada entra).
  idRepasse: number | null;
  statusRepasse: string | null;
}
