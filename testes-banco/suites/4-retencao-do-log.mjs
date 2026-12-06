import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P = (process.env.PASTA_SQL || RAIZ_SQL) + '/';
const db = new PGlite({ extensions: EXTENSOES });
for (const f of ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario']) await db.exec(fs.readFileSync(P + f + '.sql', 'utf8'));
if (process.argv[2]) { const t = fs.readFileSync(process.argv[2], 'utf8'); await db.exec(t); await db.exec(t); console.log('aplicado 2x', process.argv[2]); }
let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN'); let r;
  try { const v = await fn(); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 160));
}
const q = async (s) => (await db.query(s)).rows;
const semear = () => db.exec(`INSERT INTO log_auditoria (tabela, identidade_registro, operacao, ocorrido_em) VALUES
  ('TESTE','a','INSERT', now() - interval '400 days'), ('TESTE','b','INSERT', now() - interval '366 days'),
  ('TESTE','c','INSERT', now() - interval '364 days'), ('TESTE','d','INSERT', now())`);
const restam = async () => (await q(`select identidade_registro i from log_auditoria where tabela='TESTE' order by 1`)).map((x) => x.i).join('');
const comoApp = () => db.exec('SET LOCAL ROLE app_nestjs');
const config = (v) => db.exec(`UPDATE configuracoes SET valor='${v}' WHERE chave='log_auditoria_retencao_dias'`);

await caso('seed: chave presente com 365, ativa, não pública', 'OK', async () => {
  const r = (await q(`select valor, ativo, publica, tipo from configuracoes where chave='log_auditoria_retencao_dias'`))[0];
  if (r?.valor !== '365' || !r.ativo || r.publica || r.tipo !== 'inteiro') throw Object.assign(new Error(), { code: 'SEED_' + JSON.stringify(r) });
  return r;
});
await caso('índice de data do log é BRIN', 'OK', async () => {
  const r = (await q(`select indexdef from pg_indexes where indexname='idx_log_auditoria_ocorrido'`))[0];
  if (!/brin/i.test(r?.indexdef ?? '')) throw Object.assign(new Error(), { code: 'NAO_BRIN_' + r?.indexdef });
});
await caso('365 dias: apaga 400 e 366, mantém 364 e hoje (como app_nestjs)', 'OK', async () => {
  await semear(); await comoApp();
  const n = (await q(`select public.limpar_log_auditoria() n`))[0].n;
  await db.exec('RESET ROLE');
  const r = await restam();
  if (n < 2 || r !== 'cd') throw Object.assign(new Error(), { code: `RESULT_${n}_${r}` });
  return { n, r };
});
await caso('deixa uma linha de rastro com quantidade e corte', 'OK', async () => {
  await semear(); await q(`select public.limpar_log_auditoria()`);
  const t = (await q(`select operacao, identidade_registro i, dados_anteriores d, id_usuario_responsavel u from log_auditoria where tabela='log_auditoria' order by id_log desc limit 1`))[0];
  if (t?.operacao !== 'DELETE' || !t.d?.quantidade || t.d.dias_retencao !== 365 || !/^anteriores a \d{4}-\d{2}-\d{2}$/.test(t.i) || t.u !== null) throw Object.assign(new Error(), { code: 'RASTRO_' + JSON.stringify(t) });
  return t;
});
await caso('sem nada a apagar: retorna 0 e não deixa rastro', 'OK', async () => {
  await db.exec(`DELETE FROM log_auditoria WHERE ocorrido_em < now() - interval '365 days'`);
  const antes = (await q(`select count(*)::int c from log_auditoria where tabela='log_auditoria'`))[0].c;
  const n = (await q(`select public.limpar_log_auditoria() n`))[0].n;
  const depois = (await q(`select count(*)::int c from log_auditoria where tabela='log_auditoria'`))[0].c;
  if (n !== 0 || depois !== antes) throw Object.assign(new Error(), { code: `RASTRO_INDEVIDO_${n}_${antes}_${depois}` });
});
await caso('rodar 2x seguidas: a segunda não apaga nada (o rastro é novo)', 'OK', async () => {
  await semear(); await q(`select public.limpar_log_auditoria()`);
  const n2 = (await q(`select public.limpar_log_auditoria() n`))[0].n;
  if (n2 !== 0) throw Object.assign(new Error(), { code: 'SEGUNDA_APAGOU_' + n2 });
});
for (const v of ['0']) {
  await caso(`valor ${v} = guardar para sempre`, 'OK', async () => {
    await semear(); await config(v);
    const n = (await q(`select public.limpar_log_auditoria() n`))[0].n;
    if (n !== 0 || (await restam()) !== 'abcd') throw Object.assign(new Error(), { code: `APAGOU_COM_${v}` });
  });
}
await caso('valor negativo é barrado pelo próprio banco (CHECK)', 'ERRO 23514', async () => { await config('-5'); });
await caso('30 dias: apaga tudo acima de 30 (TESTE a, b, c) e mantém hoje', 'OK', async () => {
  await semear(); await config('30');
  await q(`select public.limpar_log_auditoria()`);
  const r = await restam(); if (r !== 'd') throw Object.assign(new Error(), { code: 'RESTOU_' + r });
});
await caso('chave ausente volta ao padrão 365 do código', 'OK', async () => {
  await semear(); await db.exec(`DELETE FROM configuracoes WHERE chave='log_auditoria_retencao_dias'`);
  await q(`select public.limpar_log_auditoria()`);
  const r = await restam(); if (r !== 'cd') throw Object.assign(new Error(), { code: 'RESTOU_' + r });
});
await caso('app_nestjs NÃO consegue DELETE direto no log', 'ERRO', async () => {
  await semear(); await comoApp();
  const r = await db.query(`DELETE FROM log_auditoria WHERE tabela='TESTE'`);
  if (r.affectedRows > 0) throw Object.assign(new Error('apagou ' + r.affectedRows), { code: 'APAGOU_DIRETO' });
  throw new Error('bloqueado sem linhas');
});
await caso('PUBLIC não executa (anon sem grant)', 'ERRO', async () => {
  await db.exec(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon_teste') THEN CREATE ROLE anon_teste; END IF; END $$`);
  await db.exec('SET LOCAL ROLE anon_teste');
  await q(`select public.limpar_log_auditoria()`);
});
console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
