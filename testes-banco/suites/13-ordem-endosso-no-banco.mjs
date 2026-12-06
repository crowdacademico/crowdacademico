// ordem_endosso calculada pelo banco: sequência, remoção, lock por campanha e limite de endossos.
import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P = (process.env.PASTA_SQL || RAIZ_SQL) + '/';
const db = new PGlite({ extensions: EXTENSOES });
for (const f of ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario']) await db.exec(fs.readFileSync(P + f + '.sql', 'utf8'));
let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN'); let r;
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 170));
}
const q = async (s) => (await db.query(s)).rows;
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };
const CAMPANHA = 10;
const dono = (await q(`select id_usuario u from campanha where id_campanha = ${CAMPANHA}`))[0].u;
const comoDono = async () => { await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','${dono}',true)`); };
const preparo = (n) => db.exec(`SET LOCAL session_replication_role = replica;
  DELETE FROM comentario WHERE id_campanha = ${CAMPANHA};
  UPDATE campanha SET status = 'ativo' WHERE id_campanha = ${CAMPANHA};
  INSERT INTO comentario (id_campanha, id_pesquisador, conteudo, endossado, ordem_endosso, ativo)
    SELECT ${CAMPANHA}, 12 + (g % 6), 'c' || g, FALSE, NULL, TRUE FROM generate_series(1, ${n}) g;
  SET LOCAL session_replication_role = origin;`);
const ids = async () => (await q(`select id_comentario i from comentario where id_campanha = ${CAMPANHA} order by id_comentario`)).map((x) => x.i);
const ordens = async () => (await q(`select ordem_endosso o from comentario where id_campanha = ${CAMPANHA} order by id_comentario`)).map((x) => x.o);

await caso('endossar sem informar a ordem: recebe 1, 2, 3 na sequência', 'OK', async () => {
  await preparo(4); await comoDono(); const [a, b, c] = await ids();
  for (const i of [a, b, c]) await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${i}`);
  const o = await ordens();
  if (JSON.stringify(o) !== JSON.stringify([1, 2, 3, null])) falha('ORDENS_' + JSON.stringify(o));
  return o;
});
await caso('remover o endosso zera a ordem; endossar de novo pega MAX + 1 dos outros (sem reaproveitar o buraco)', 'OK', async () => {
  await preparo(4); await comoDono(); const [a, b, c] = await ids();
  for (const i of [a, b, c]) await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${i}`);
  await db.exec(`UPDATE comentario SET endossado = FALSE WHERE id_comentario = ${a}`);
  const meio = await ordens();
  if (meio[0] !== null) falha('NAO_ZEROU');
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${a}`);
  const o = await ordens();
  if (o[0] !== 4) falha('ESPERADO_4_' + JSON.stringify(o));
  return o;
});
await caso('endosso removido por moderação (ativo = FALSE) não conta para o MAX', 'OK', async () => {
  await preparo(3); await comoDono(); const [a, b, c] = await ids();
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${a}`);
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${b}`);
  await db.exec(`UPDATE comentario SET ativo = FALSE WHERE id_comentario = ${b}`);
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${c}`);
  const o = await ordens();
  if (o[2] !== 2) falha('ESPERADO_2_' + JSON.stringify(o));
  return o;
});
await caso('o 5º endosso continua barrado pelo limite (91021), agora sem o Nest informar a ordem', 'ERRO 91021', async () => {
  await preparo(6); await comoDono(); const t = await ids();
  for (const i of t.slice(0, 4)) await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${i}`);
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${t[4]}`);
});
await caso('o autor do comentário (nem dono nem moderação) que tenta endossar continua barrado (92008)', 'ERRO 92008', async () => {
  await preparo(4);
  const linha = (await q(`select id_comentario i, id_pesquisador p from comentario where id_campanha = ${CAMPANHA} and id_pesquisador <> ${dono} order by id_comentario limit 1`))[0];
  await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','${linha.p}',true)`);
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${linha.i}`);
});
await caso('a trigger pega o lock por campanha (advisory 92008) ao endossar', 'OK', async () => {
  await preparo(2); await comoDono(); const [a] = await ids();
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${a}`);
  const n = (await q(`select count(*)::int n from pg_locks where locktype = 'advisory' and classid = 92008 and objid = ${CAMPANHA}`))[0].n;
  if (n < 1) falha('SEM_LOCK');
  return n;
});
await caso('UPDATE que não mexe em endossado não recalcula nem trava a ordem', 'OK', async () => {
  await preparo(2); await comoDono(); const [a] = await ids();
  await db.exec(`UPDATE comentario SET endossado = TRUE WHERE id_comentario = ${a}`);
  await db.exec(`UPDATE comentario SET ativo = TRUE WHERE id_comentario = ${a}`);
  const o = await ordens();
  if (o[0] !== 1) falha('MUDOU_' + JSON.stringify(o));
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
