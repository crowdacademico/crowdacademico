// O dono da campanha exclui um comentário recebido (apaga de vez; o autor pode comentar de novo) ou exclui e bloqueia
// (fica inativo e guardado; a vaga de um comentário por campanha continua ocupada, então o autor não comenta mais
// ali). Só o dono exclui, e só comentário ativo: apagar um bloqueado desfaria o bloqueio.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

// Comentário 6: do Eduardo na campanha 3 (no ar), da Ana, sem endosso. Autor, dono e campanha lidos do seed.
const COMENTARIO = 6;
const { autora: AUTORA, dono: DONO, campanha: CAMPANHA } = (await db.query(`SELECT c.id_pesquisador AS autora,
  ca.id_usuario AS dono, c.id_campanha AS campanha FROM comentario c JOIN campanha ca USING (id_campanha)
  WHERE c.id_comentario = ${COMENTARIO}`)).rows[0];
const OUTRA = 13;
const MODERADOR = 3;

// Roda os passos [usuário, sql] em sequência como app_nestjs, dentro de BEGIN ... ROLLBACK. Devolve o resultado do
// último passo: o valor (consulta de uma linha e uma coluna), 'OK linhas=N' ou 'ERRO <SQLSTATE>'.
async function passos(...lista) {
  await db.exec('BEGIN');
  let r;
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    for (const [u, sql] of lista) {
      await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
      const x = await db.query(sql);
      r = x.rows.length === 1 && x.fields.length === 1 ? String(Object.values(x.rows[0])[0]) : 'OK linhas=' + (x.affectedRows ?? 0);
    }
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 40));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

// O dono exclui e bloqueia sem apagar (o comentário fica guardado para a moderação); só a
// moderação apaga de vez. "Excluir" não ocupa a vaga de um comentário por campanha; "Excluir e bloquear" ocupa.
const excluir = `UPDATE comentario SET ativo = FALSE, endossado = FALSE WHERE id_comentario = ${COMENTARIO}`;
const bloquear = `UPDATE comentario SET ativo = FALSE, endossado = FALSE, bloqueado = TRUE WHERE id_comentario = ${COMENTARIO}`;
const apagar = `DELETE FROM comentario WHERE id_comentario = ${COMENTARIO}`;
const continuaGuardado = `SELECT count(*)::int FROM comentario WHERE id_comentario = ${COMENTARIO}`;
const comentarDeNovo = `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (${CAMPANHA}, ${AUTORA}, 'Comentário de novo')`;

caso('dono exclui comentário recebido (fica guardado)', await passos([DONO, excluir], [MODERADOR, continuaGuardado]), '1');
caso('excluído sem bloqueio: a autora comenta de novo', await passos([DONO, excluir], [AUTORA, comentarDeNovo]), 'OK linhas=1');
caso('dono bloqueia (exclui e bloqueia)', await passos([DONO, bloquear]), 'OK linhas=1');
caso('bloqueado: a autora não comenta de novo (91065)', await passos([DONO, bloquear], [AUTORA, comentarDeNovo]), 'ERRO 91065');
caso('bloqueado: a autora não reativa', await passos([DONO, bloquear], [AUTORA, `UPDATE comentario SET ativo = TRUE WHERE id_comentario = ${COMENTARIO}`]), 'ERRO 92005');
caso('a autora não se desbloqueia (92046)', await passos([DONO, bloquear], [AUTORA, `UPDATE comentario SET bloqueado = FALSE WHERE id_comentario = ${COMENTARIO}`]), 'ERRO 92046');
caso('outra pesquisadora não bloqueia (nem enxerga)', await passos([OUTRA, bloquear]), 'OK linhas=0');
caso('dono não apaga de vez', await passos([DONO, apagar]), 'OK linhas=0');
caso('autora não apaga de vez', await passos([AUTORA, apagar]), 'OK linhas=0');
caso('moderação apaga de vez', await passos([MODERADOR, apagar]), 'OK linhas=1');
caso('moderação mostra de novo e o bloqueio sai', await passos([DONO, bloquear],
  [MODERADOR, `UPDATE comentario SET ativo = TRUE WHERE id_comentario = ${COMENTARIO}`],
  [MODERADOR, `SELECT bloqueado::text FROM comentario WHERE id_comentario = ${COMENTARIO}`]), 'false');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
