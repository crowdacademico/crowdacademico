// Recompensa (o Mural dos apoiadores: quem vê e quem cria; as regras estão na suíte 62) e seguir
// pesquisador (RF-028).
import { montarBanco, montarBancoDeProducao, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
const producao = await montarBancoDeProducao();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (s, banco = db) => Object.values((await banco.query(s)).rows[0] ?? {})[0];
const contarComo = async (banco, u, sql) => {
  await banco.exec('BEGIN');
  try {
    await banco.exec('SET LOCAL ROLE app_nestjs');
    await banco.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    return Number((await banco.query(sql)).rows[0].n);
  } finally {
    await banco.exec('ROLLBACK');
  }
};

// --- Recompensa = Mural dos apoiadores ------------------------------------------------------------
// As regras do mural (soma, desistência, anônimo, trava) estão na suíte 62. Aqui, só quem vê e quem cria.
caso('o seed tem 7 murais, um por campanha', await um("SELECT count(*) || ' ' || count(DISTINCT id_campanha) FROM recompensa"), '7 7');
const SEM_MURAL = 4;
const dono = await um(`SELECT id_usuario FROM campanha WHERE id_campanha = ${SEM_MURAL}`);
const estranho = await um(`SELECT u.id_usuario FROM usuario u WHERE NOT u.deletado AND u.id_usuario <> ${dono}
  AND NOT EXISTS (SELECT 1 FROM campanha c WHERE c.id_usuario = u.id_usuario) ORDER BY u.id_usuario LIMIT 1`);
caso('a recompensa em si é pública (aparece na página da campanha)', await contarComo(producao, estranho, 'SELECT count(*) AS n FROM recompensa'),
  await um('SELECT count(*) FROM recompensa'));
caso('só o dono cria o mural da campanha', await comoUsuario(db, estranho,
  `INSERT INTO recompensa (id_campanha, valor_minimo) VALUES (${SEM_MURAL}, 10)`), 'ERRO 42501');
caso('o dono cria', await comoUsuario(db, dono,
  `INSERT INTO recompensa (id_campanha, valor_minimo, descricao) VALUES (${SEM_MURAL}, 10, 'Obrigado!')`), 'OK linhas=1');

// --- Seguir pesquisador -----------------------------------------------------------------------------------------
const pesquisador = await um(`SELECT id_usuario FROM perfil_pesquisador WHERE id_usuario <> ${estranho} AND id_usuario NOT IN (
  SELECT id_pesquisador FROM seguir_pesquisador WHERE id_usuario = ${estranho}) ORDER BY id_usuario LIMIT 1`);
caso('seguir um pesquisador', await comoUsuario(db, estranho, `INSERT INTO seguir_pesquisador (id_usuario, id_pesquisador) VALUES (${estranho}, ${pesquisador})`), 'OK linhas=1');
caso('não segue em nome de outra conta', await comoUsuario(db, estranho, `INSERT INTO seguir_pesquisador (id_usuario, id_pesquisador) VALUES (${dono}, ${pesquisador})`), 'ERRO 42501');
caso('não segue a si mesmo: 23514', await comoUsuario(db, pesquisador, `INSERT INTO seguir_pesquisador (id_usuario, id_pesquisador) VALUES (${pesquisador}, ${pesquisador})`), 'ERRO 23514');
const jaSegue = (await db.query('SELECT id_usuario, id_pesquisador FROM seguir_pesquisador LIMIT 1')).rows[0];
caso('não segue duas vezes: 23505', await comoUsuario(db, jaSegue.id_usuario,
  `INSERT INTO seguir_pesquisador (id_usuario, id_pesquisador) VALUES (${jaSegue.id_usuario}, ${jaSegue.id_pesquisador})`), 'ERRO 23505');
caso('em produção, cada conta vê só quem ela segue', await contarComo(producao, estranho, `SELECT count(*) AS n FROM seguir_pesquisador WHERE id_usuario <> ${estranho}`), 0);
caso('a contagem de seguidores é a de verdade', await um(`SELECT public.contar_seguidores_pesquisador(${jaSegue.id_pesquisador})`),
  await um(`SELECT count(*) FROM seguir_pesquisador WHERE id_pesquisador = ${jaSegue.id_pesquisador}`));

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
