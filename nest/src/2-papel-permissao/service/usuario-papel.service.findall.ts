import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { UsuarioPapelResponse } from '../dto/response/usuario-papel.response';

@Injectable()
export class UsuarioPapelServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  // Com idUsuario: os papéis de uma conta (modal de usuário). Sem: os vínculos de todo mundo de uma vez (coluna
  // "papel" da listagem de Usuários, sem uma requisição por linha). pol_usuariopapel_select (04) decide quem vê o
  // quê: cada pessoa vê os próprios vínculos, e quem tem papel_gerenciar vê os de todos. Sem permissão, a RLS só
  // devolve menos linhas (sem erro): não dá para saber se a conta não tem papel ou se só não dava para ver.
  async executar(idUsuario?: number): Promise<UsuarioPapelResponse[]> {
    let query = this.database
      .obterBanco()
      .selectFrom('usuario_papel')
      .innerJoin('papel', 'papel.id_papel', 'usuario_papel.id_papel')
      .select([
        'usuario_papel.id_usuario',
        'usuario_papel.id_papel',
        'papel.nome as nomePapel',
        'papel.codigo as codigoPapel',
        'papel.ordem_exibicao as ordemExibicao',
        'usuario_papel.suspenso_ate',
      ])
      .orderBy('usuario_papel.id_usuario')
      .orderBy('papel.ordem_exibicao');
    if (idUsuario !== undefined) {
      query = query.where('usuario_papel.id_usuario', '=', idUsuario);
    }

    const linhas = await query.execute();
    return linhas.map((l) => ({
      idUsuario: l.id_usuario,
      idPapel: l.id_papel,
      nomePapel: l.nomePapel,
      codigoPapel: l.codigoPapel,
      ordemExibicao: l.ordemExibicao,
      suspensoAte: l.suspenso_ate,
    }));
  }
}
