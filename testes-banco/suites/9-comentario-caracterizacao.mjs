// CARACTERIZAÇÃO da tabela comentario, como em 8-campanha-caracterizacao.mjs (snapshots/comentario.json).
// "endossar_sem_ordem": a ordem do endosso é calculada pelo banco (ou dá 91021 no limite).
import { comoUsuario, compararOuGravar, montarBancoDeProducao as montarBanco, replica, resumo } from '../comum.mjs';

const db = await montarBanco();
const CAMPANHA = 21; // no ar, do Pesquisador Sistema (7), que não é nenhum dos comentaristas abaixo
const dono = (await db.query(`select id_usuario u from campanha where id_campanha = ${CAMPANHA}`)).rows[0].u;

const COMENTARIOS = replica(`
  DELETE FROM comentario WHERE id_campanha = ${CAMPANHA};
  INSERT INTO comentario (id_campanha, id_pesquisador, conteudo, endossado, ordem_endosso, ativo) VALUES
    (${CAMPANHA}, 12, 'primeiro', TRUE, 1, TRUE),
    (${CAMPANHA}, 13, 'segundo', FALSE, NULL, TRUE),
    (${CAMPANHA}, 14, 'moderado', FALSE, NULL, FALSE)`);
const LIMITE = replica(`
  DELETE FROM comentario WHERE id_campanha = ${CAMPANHA};
  INSERT INTO comentario (id_campanha, id_pesquisador, conteudo, endossado, ordem_endosso, ativo) VALUES
    (${CAMPANHA}, 12, 'e1', TRUE, 1, TRUE), (${CAMPANHA}, 14, 'e2', TRUE, 2, TRUE),
    (${CAMPANHA}, 16, 'e3', TRUE, 3, TRUE), (${CAMPANHA}, 17, 'e4', TRUE, 4, TRUE),
    (${CAMPANHA}, 13, 'quinto', FALSE, NULL, TRUE)`);
const status = (st) => replica(`UPDATE campanha SET status = '${st}' WHERE id_campanha = ${CAMPANHA}`);

const ESTADOS = {
  ativo: status('ativo') + COMENTARIOS,
  encerrado: status('encerrado') + COMENTARIOS,
  encerrado_moderacao: status('encerrado_moderacao') + COMENTARIOS,
  rejeitado: status('rejeitado') + COMENTARIOS,
  ativo_no_limite_de_endossos: status('ativo') + LIMITE,
};
const ID = '(SELECT public.id_usuario_atual())';
const OPERACOES = {
  inserir_como_si_mesmo: `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (${CAMPANHA}, ${ID}, 'novo comentario')`,
  inserir_como_outro: `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (${CAMPANHA}, 15, 'novo comentario')`,
  inserir_ja_endossado: `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo, endossado, ordem_endosso) VALUES (${CAMPANHA}, 15, 'x', TRUE, 9)`,
  inserir_texto_gigante: `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (${CAMPANHA}, 15, repeat('a', 500))`,
  editar_texto_de_outro: `UPDATE comentario SET conteudo = 'editado' WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 12`,
  editar_o_proprio_texto: `UPDATE comentario SET conteudo = 'editado' WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = ${ID}`,
  endossar_com_ordem: `UPDATE comentario SET endossado = TRUE, ordem_endosso = 2 WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 13`,
  'futuro|endossar_sem_ordem': `UPDATE comentario SET endossado = TRUE WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 13`,
  desendossar: `UPDATE comentario SET endossado = FALSE, ordem_endosso = NULL WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 12`,
  desativar: `UPDATE comentario SET ativo = FALSE WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 13`,
  reativar_moderado: `UPDATE comentario SET ativo = TRUE WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 14`,
  apagar: `DELETE FROM comentario WHERE id_campanha = ${CAMPANHA} AND id_pesquisador = 13`,
};
const USUARIOS = { anonimo: null, admin_1: 1, dono_da_campanha: dono, comentarista_12: 12, comentarista_13: 13, pesquisador_15: 15, usuario_comum_23: 23 };

const resultados = {};
let contador = 0;
for (const [nomeEstado, preparo] of Object.entries(ESTADOS)) {
  for (const [nomeUsuario, u] of Object.entries(USUARIOS)) {
    for (const [nomeOp, sql] of Object.entries(OPERACOES)) {
      resultados[`${nomeEstado}|${nomeUsuario}|${nomeOp}`] = await comoUsuario(db, u, sql, preparo);
      contador++;
    }
  }
}
const dist = {};
for (const v of Object.values(resultados)) dist[v] = (dist[v] ?? 0) + 1;
console.log('distribuição:', JSON.stringify(dist));

const { diferencas } = compararOuGravar('comentario', resultados);
if (diferencas.length) {
  console.log(`✘ ${diferencas.length} diferença(s) contra o snapshot (as 15 primeiras):`);
  for (const d of diferencas.slice(0, Number(process.env.MOSTRAR ?? 15))) console.log('  ', d);
}
resumo(contador, diferencas.length);
