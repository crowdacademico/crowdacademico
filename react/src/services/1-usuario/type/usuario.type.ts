import type { TipoTermo } from '../../5-termo-uso/type/termo-uso.type';

// Espelha nest/src/1-usuario/dto/response/*.ts, arquivo por arquivo; nada avisa se os dois desalinharem. Datas
// são string: no JSON, o Date do Nest chega como ISO 8601.

// Espelha usuario.response.ts (UsuarioResponse).
export interface UsuarioResponse {
  idUsuario: number;
  nome: string;
  email: string;
  idImagemPerfil: number | null;
  criadoEm: string;
  emailVerificado: boolean;
  ultimoLoginEm: string | null;
  // Opcional de propósito - só GET /usuario/:id e PATCH resolvem isto de
  // verdade; a listagem (GET /usuario) nunca preenche.
  avatarUrl?: string | null;
  // Mesma regra de avatarUrl. `false` = a tela nem pede o perfil de pesquisador (seria 404).
  ehPesquisador?: boolean;
}

// Espelha usuario.response-login-history.ts.
export interface UsuarioResponseLoginHistory {
  logadoEm: string;
}

// Espelha usuario.response-accepted-term.ts (Consultar Usuário: onde fica registrado o aceite do Termo de Uso).
export interface UsuarioResponseAcceptedTerm {
  idTermo: number;
  tipo: TipoTermo;
  versao: string;
  aceitoEm: string;
}

// Espelha nest/src/1-usuario/dto/request/*.ts.

// Espelha usuario.request-create.ts.
export interface UsuarioRequestCreate {
  nome: string;
  email: string;
  senha: string;
  idImagemPerfil?: number;
}

// Espelha usuario.request-update.ts.
export interface UsuarioRequestUpdate {
  nome?: string;
  idImagemPerfil?: number | null;
  novaSenha?: string;
  senhaAtual?: string;
}
