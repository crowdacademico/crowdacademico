import { Kysely, sql } from 'kysely';
import { DB } from '../../commons/database/db.types';

// Campanha com os nomes do pesquisador e da área, para o front não baixar os catálogos. LEFT JOIN: a RLS pode
// esconder o usuário (conta excluída), e a campanha continua aparecendo. precisa_revisao_score só vem para quem
// aprova e nunca bloqueia nada (DOCUMENTACAO_BD.md [05-I-1]).
export function selecionarCampanhaComNomes(db: Kysely<DB>) {
  return db
    .selectFrom('campanha')
    .leftJoin('usuario', 'usuario.id_usuario', 'campanha.id_usuario')
    .leftJoin(
      'perfil_pesquisador',
      'perfil_pesquisador.id_usuario',
      'campanha.id_usuario',
    )
    .leftJoin(
      'area_conhecimento',
      'area_conhecimento.id_area_conhecimento',
      'campanha.id_area_conhecimento',
    )
    .leftJoin('arquivo as arquivo_capa', (join) =>
      join
        .onRef('arquivo_capa.id_arquivo', '=', 'campanha.id_imagem_capa')
        .on('arquivo_capa.ativo', '=', true),
    )
    .leftJoin('arquivo as arquivo_foto', (join) =>
      join
        .onRef('arquivo_foto.id_arquivo', '=', 'usuario.id_imagem_perfil')
        .on('arquivo_foto.ativo', '=', true),
    )
    .selectAll('campanha')
    .select([
      'usuario.nome as nome_pesquisador',
      sql<string | null>`CASE
        WHEN perfil_pesquisador.tipo_vinculo = 'institucional'
        THEN perfil_pesquisador.vinculo_institucional
      END`.as('instituicao_pesquisador'),
      'area_conhecimento.nome as nome_area',
      'arquivo_capa.chave as imagem_capa_chave',
      'arquivo_foto.chave as foto_pesquisador_chave',
    ])
    .select(
      sql<boolean | null>`CASE
        WHEN campanha.status = 'aguardando_aprovacao' AND public.tem_permissao('campanha_aprovar')
        THEN public.fn_precisa_revisao_score(campanha.id_usuario)
      END`.as('precisa_revisao_score'),
    );
}
