import type { Kysely } from 'kysely';
import type { DB } from '../../commons/database/db.types';
import { PERFIL_PESQUISADOR_COLUNAS_SELECT_QUALIFICADAS } from '../constants/perfil-pesquisador.constants';

// O perfil com o nome e a foto (ativa) da conta: a base da listagem e da busca de um perfil. pol_perfil_select (04)
// usa usuario_visivel(): o perfil é público de propósito; o que muda por permissão é só o CPF.
export function consultarPerfilComNomeEFoto(db: Kysely<DB>) {
  return db
    .selectFrom('perfil_pesquisador')
    .leftJoin('usuario', 'usuario.id_usuario', 'perfil_pesquisador.id_usuario')
    .leftJoin('arquivo as foto', (join) =>
      join
        .onRef('foto.id_arquivo', '=', 'usuario.id_imagem_perfil')
        .on('foto.ativo', '=', true),
    )
    .select(PERFIL_PESQUISADOR_COLUNAS_SELECT_QUALIFICADAS)
    .select(['usuario.nome as nome', 'foto.chave as foto_chave']);
}
