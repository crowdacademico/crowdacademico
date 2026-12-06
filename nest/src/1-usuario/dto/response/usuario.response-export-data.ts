// Exportação de dados (LGPD art. 18, RF-017): cada seção é um array, mesmo vazio. Dado de terceiro fica de fora
// (denúncias contra o titular, comentários de outros, log de auditoria).
export class UsuarioResponseExportData {
  geradoEm: Date;
  secoesIncluidas: string[];

  conta: {
    idUsuario: number;
    nome: string;
    email: string;
    emailVerificado: boolean;
    criadoEm: Date;
    ultimoLoginEm: Date | null;
  };

  // null = nunca foi/não é pesquisador. cpf mascarado (3 primeiros + 2
  // últimos dígitos) - decisão consciente (ver comentário no service):
  // incluir o CPF em texto puro exigiria construir reautenticação por senha
  // do zero, mecanismo que não existe em nenhum outro lugar do sistema hoje.
  perfilPesquisador: {
    cpfMascarado: string;
    tituloAcademico: string;
    tipoVinculo: string;
    vinculoInstitucional: string | null;
    statusPesquisador: string;
    ativadoEm: Date | null;
    scoreAtual: number;
  } | null;

  linksAcademicos: Array<{
    tipo: string;
    url: string;
    rotulo: string | null;
    ordem: number | null;
  }>;

  // Cada campanha já traz orçamento/cronograma/atualizações embutidos -
  // são satélites dela, não faz sentido listar em seção separada
  // desconectados de qual campanha pertencem.
  campanhas: Array<{
    idCampanha: number;
    titulo: string;
    descricao: string | null;
    status: string;
    modelo: string;
    metaFinanceira: string;
    valorBrutoArrecadado: string;
    criadoEm: Date;
    orcamento: Array<{
      categoria: string;
      descricao: string | null;
      valor: string;
    }>;
    cronograma: Array<{
      titulo: string;
      descricao: string | null;
      dataPrevista: Date;
    }>;
    atualizacoes: Array<{
      titulo: string;
      conteudo: string;
      publicadoEm: Date;
    }>;
  }>;

  // Só os comentários que ELE escreveu (id_pesquisador = titular) - nunca
  // os que recebeu de outros pesquisadores em campanhas dele.
  // Títulos e nomes: para a versão HTML da exportação ser legível. null quando a campanha ou o
  // pesquisador não está mais visível (excluído ou fora do ar).
  comentariosEscritos: Array<{
    idCampanha: number;
    tituloCampanha: string | null;
    conteudo: string;
    endossado: boolean;
    criadoEm: Date;
  }>;

  seguindoCampanhas: Array<{
    idCampanha: number;
    tituloCampanha: string | null;
    seguidoEm: Date;
  }>;
  seguindoPesquisadores: Array<{
    idPesquisador: number;
    nomePesquisador: string | null;
    seguidoEm: Date;
  }>;

  contribuicoes: Array<{
    idCampanha: number;
    tituloCampanha: string | null;
    valor: string;
    meioPagamento: string;
    status: string;
    anonima: boolean;
    criadoEm: Date;
  }>;

  aceitesTermos: Array<{
    idTermo: number;
    tipoTermo: string | null;
    versao: string | null;
    aceitoEm: Date;
  }>;
  // Rejeições das campanhas do titular, sem o administrador que rejeitou (dado de terceiro, como nas denúncias).
  historicoRejeicoes: Array<{
    idCampanha: number;
    tituloCampanha: string;
    justificativa: string | null;
    rejeitadoEm: Date;
  }>;

  // Histórico de login (origem='login', mesmo filtro de
  // UsuarioServiceFindAllLogins - renovação silenciosa de token não conta
  // como "sessão" pra este propósito).
  sessoes: Array<{ logadoEm: Date; ip: string | null }>;
  // Por quantos dias as sessões ficam guardadas (sessao_retencao_dias; 0 = para sempre): os logins mais antigos já
  // foram apagados pela limpeza diária.
  sessoesRetencaoDias: number;
}
