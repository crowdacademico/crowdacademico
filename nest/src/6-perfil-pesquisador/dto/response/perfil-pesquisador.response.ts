import {
  StatusPesquisador,
  TipoVinculo,
  TituloAcademico,
} from '../../../commons/database/db.types';

// cpf é null sem permissão (o campo continua no tipo). cpf_hash nunca sai: é só chave de busca interna.
export class PerfilPesquisadorResponse {
  idUsuario: number;
  cpf: string | null;
  tipoVinculo: TipoVinculo;
  vinculoInstitucional: string | null;
  tituloAcademico: TituloAcademico;
  statusPesquisador: StatusPesquisador;
  ativadoEm: Date | null;
  scoreAtual: number;
  scoreAtualizadoEm: Date | null;
  // Dados públicos de quem é pesquisador (página pública, Explorar): GET /usuario/:id exige login e permissão, então o
  // nome e a foto vêm daqui. Só a listagem e o detalhe preenchem; nas outras respostas ficam null.
  nome: string | null;
  avatarUrl: string | null;
}
