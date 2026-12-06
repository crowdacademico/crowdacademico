// Campanha sempre nasce 'rascunho': o app_nestjs só tem INSERT nas colunas do formulário (06), então criar já
// em outro status, já aprovada, com taxa ou com valor arrecadado é recusado (42501). Criar rascunho continua
// funcionando, e o "criar para outro" do Campo de Testes (função SECURITY DEFINER) também.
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
const [{ u: DONO, a: AREA }] = await q('select id_usuario u, id_area_conhecimento a from campanha where id_campanha = 6');
const como = async (id) => { await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','${id}',true)`); };
const criar = (extraCol = '', extraVal = '') =>
  q(`INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira${extraCol}) VALUES (${DONO}, ${AREA}, 'Nova', 1000${extraVal}) RETURNING status`);

await caso('dono cria rascunho (colunas do formulário)', 'OK "rascunho"', async () => { await como(DONO); return (await criar(', modelo, descricao', ", 'flexivel', 'd'"))[0].status; });
for (const st of ['aguardando_aprovacao', 'ativo', 'sucesso']) {
  await caso(`dono cria já em '${st}': 42501`, 'ERRO 42501', async () => { await como(DONO); await criar(', status', `, '${st}'`); });
}
await caso('dono cria já aprovada (aprovado_em): 42501', 'ERRO 42501', async () => { await como(DONO); await criar(', aprovado_em', ', now()'); });
await caso('dono cria com taxa própria: 42501', 'ERRO 42501', async () => { await como(DONO); await criar(', taxa_plataforma', ', 0'); });
await caso('dono cria com valor arrecadado: 42501', 'ERRO 42501', async () => { await como(DONO); await criar(', valor_bruto_arrecadado', ', 999999'); });
await caso('admin também não cria já ativa: 42501', 'ERRO 42501', async () => { await como(1); await criar(', status', ", 'ativo'"); });
await caso('"criar para outro" (função) continua criando rascunho', 'OK "rascunho"', async () => {
  await como(1);
  const fn = (await q(`select p.oid::regprocedure::text f from pg_proc p where proname = 'criar_campanha_para_outro'`))[0]?.f;
  if (!fn) return 'função não encontrada';
  const [{ id }] = await q(`select public.criar_campanha_para_outro(${DONO}, ${AREA}, 'Para outro', NULL, 1000, NULL, NULL, NULL, NULL) id`);
  return (await q(`select status from campanha where id_campanha = ${id}`))[0].status;
});

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
