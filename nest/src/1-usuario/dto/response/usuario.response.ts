// Usuário sem os campos sensíveis (senha_hash, tentativas, bloqueio, IP do login, deletado_por). ultimoLoginEm é só
// a data, sem o IP.
export class UsuarioResponse {
  idUsuario: number;
  nome: string;
  email: string;
  idImagemPerfil: number | null;
  criadoEm: Date;
  emailVerificado: boolean;
  ultimoLoginEm: Date | null;
  // Opcional de propósito: só quem busca UM usuário por vez (findOne, update) resolve isto de verdade (1 query
  // barata a mais); findAll (a listagem) nunca preenche, para não virar N+1 resolvendo avatar de cada linha da
  // tabela. `undefined` aqui = "não resolvido", diferente de `null` = "resolvido, é o avatar padrão/sem foto".
  avatarUrl?: string | null;
  // Mesmo raciocínio de avatarUrl: só quem busca UM usuário (findOne, update) resolve; a listagem não preenche.
  ehPesquisador?: boolean;
}
