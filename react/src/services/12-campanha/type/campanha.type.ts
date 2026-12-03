import type { StatusCampanha } from '../constants/status-campanha.constants';

// Valores do ENUM modelo_campanha, vindos do banco (enums-do-banco.gerado.ts).
import type { ModeloCampanha } from '../../constant/type/enums-do-banco.gerado';
export type { ModeloCampanha };

// Espelha nest/src/12-campanha/dto/response/campanha.response.ts.
// StatusCampanha reaproveitado da fase 1 (constants/status-campanha.constants.ts).
export interface CampanhaResponse {
  idCampanha: number;
  idUsuario: number;
  idAdmin: number | null;
  idAreaConhecimento: number;
  titulo: string;
  modelo: ModeloCampanha;
  metaFinanceira: number;
  valorBrutoArrecadado: number;
  taxaPlataforma: number | null;
  descricao: string | null;
  dataInicio: string | null;
  dataFim: string | null;
  status: StatusCampanha;
  aprovadoEm: string | null;
  enviadoAprovacaoEm: string | null;
  encerradoEm: string | null;
  videoApresentacaoUrl: string | null;
  idImagemCapa: number | null;
  imagemCapaUrl: string | null;
  // A capa também de fundo no banner do topo da página da campanha.
  capaNoBanner: boolean;
  criadoEm: string;
  // Dados públicos resolvidos pelo backend em listar e consultar; nulos nas outras respostas ou se a RLS escondeu
  // o usuário/perfil. precisaRevisaoScore: sinal para quem aprova, só na fila de aprovação, senão null.
  nomePesquisador: string | null;
  instituicaoPesquisador: string | null;
  // Foto de perfil do pesquisador; null sem foto (AvatarUsuario mostra a inicial).
  fotoPesquisadorUrl: string | null;
  nomeArea: string | null;
  precisaRevisaoScore: boolean | null;
  // Só vêm preenchidos em GET /campanha/:id de uma campanha 'rejeitado'
  // (ciclo de rejeição e reenvio, DOCUMENTACAO_BD.md [05-K-2-B]); nas outras respostas
  // ficam null/false.
  reenviosRestantes: number | null;
  prazoReenvioAte: string | null;
  somenteLeitura: boolean;
  // Só em GET /campanha/:id: campos que o banco não deixa mudar agora (fn_campanha_campos_bloqueados), com os nomes deste tipo.
  camposBloqueados: string[];
  // Só em GET /campanha/:id (RF-091): o que o pesquisador receberia hoje e a taxa usada. Nas demais respostas, null.
  valorLiquidoEstimado: number | null;
  taxaAplicada: number | null;
  // Só em GET /campanha/:id e só para quem pode aprovar campanha: quem aprovou. Para os outros, null.
  nomeAprovador: string | null;
  // Idem, quem encerrou ("Sistema" quando foi o fim do prazo). Para os outros, ou sem registro no log, null.
  nomeEncerrador: string | null;
}

// Espelha nest/src/21-historico-rejeicao/dto/response/historico-rejeicao.response.ts. "Onde fica registrado" o
// motivo de uma campanha ter sido rejeitada: mesma ideia de UsuarioResponseAcceptedTerm (usuario.type.ts), mas
// do lado de campanha em vez de usuário.
export interface HistoricoRejeicaoResponse {
  idRejeicao: number;
  idUsuarioDono: number;
  tituloCampanha: string;
  nomeAdmin: string | null;
  justificativa: string | null;
  rejeitadoEm: string;
}

// Espelha nest/src/12-campanha/dto/request/campanha.request-create.ts. Datas em ISO 8601. Sem `modelo`, o banco aplica
// o padrão ('all-or-nothing').
export interface CampanhaRequestCreate {
  titulo: string;
  idAreaConhecimento: number;
  modelo?: ModeloCampanha;
  metaFinanceira: number;
  descricao?: string;
  dataInicio?: string;
  dataFim?: string;
  videoApresentacaoUrl?: string | null;
  idImagemCapa?: number | null;
  capaNoBanner?: boolean;
}

// Espelha campanha.request-update.ts: os mesmos campos, todos opcionais. Status nunca muda por aqui (só por
// enviar/aprovar/rejeitar).
export type CampanhaRequestUpdate = Omit<Partial<CampanhaRequestCreate>, 'idImagemCapa'> & {
  idImagemCapa?: number | null;
};
