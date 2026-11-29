import type { Kysely } from 'kysely';
import type { DB } from '../../commons/database/db.types';

// A linha do log com o nome de quem fez (LEFT JOIN: conta excluída deixa o nome vazio, não esconde a linha), mais nova
// primeiro. Desempate pelo id: o que entra na mesma transação (o seed, uma ação que grava várias linhas) tem o mesmo
// horário. pol_log_auditoria_select (04 [04-L]) decide o que aparece: log_visualizar vê tudo; os outros, as próprias.
export function consultarLogComResponsavel(db: Kysely<DB>) {
  return db
    .selectFrom('log_auditoria')
    .leftJoin(
      'usuario',
      'usuario.id_usuario',
      'log_auditoria.id_usuario_responsavel',
    )
    .select([
      'log_auditoria.id_log',
      'log_auditoria.tabela',
      'log_auditoria.identidade_registro',
      'log_auditoria.operacao',
      'log_auditoria.id_usuario_responsavel',
      'usuario.nome as nome_responsavel',
      'log_auditoria.campos_alterados',
      'log_auditoria.dados_anteriores',
      'log_auditoria.dados_novos',
      'log_auditoria.ocorrido_em',
    ])
    .orderBy('log_auditoria.ocorrido_em', 'desc')
    .orderBy('log_auditoria.id_log', 'desc');
}
