import type { Kysely } from 'kysely';
import type { DB } from '../../commons/database/db.types';

// A área com o nome da grande área pai (nomePai): a base da listagem e da busca de uma área. pol_area_select (04) é
// USING(true): catálogo público, lido mesmo sem login.
export function consultarAreaComPai(db: Kysely<DB>) {
  return db
    .selectFrom('area_conhecimento as area')
    .leftJoin(
      'area_conhecimento as pai',
      'pai.id_area_conhecimento',
      'area.id_pai',
    )
    .select([
      'area.id_area_conhecimento',
      'area.codigo_cnpq',
      'area.nome',
      'area.id_pai',
      'area.ativo',
      'pai.nome as nome_pai',
    ]);
}
