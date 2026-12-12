// Papéis de usuário só do dono ou de quem tem papel_gerenciar, e dashboard só com relatorio_visualizar.
import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import { SQL_REMOVER_LEITURA_DE_DESENVOLVIMENTO, EXTENSOES } from '../comum.mjs';
const P = (process.env.PASTA_SQL || RAIZ_SQL) + '/';
const db = new PGlite({ extensions: EXTENSOES });
for (const f of ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario']) await db.exec(fs.readFileSync(P + f + '.sql', 'utf8'));
// Banco como em produção (bloco "modo produção" do deploy, comum.mjs).
await db.exec(SQL_REMOVER_LEITURA_DE_DESENVOLVIMENTO);
let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN'); let r;
  try { const v = await fn(); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 170));
}
const q = async (s) => (await db.query(s)).rows;
const como = async (id) => { await db.exec('SET LOCAL ROLE app_nestjs'); if (id !== null) await db.query(`select set_config('app.id_usuario_atual','${id}',true)`); };
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };
const totalPapeis = (await q('select count(*)::int n from usuario_papel'))[0].n;

// ---- usuario_papel
await caso('admin (1) vê todos os vínculos de papel', 'OK', async () => {
  await como(1);
  const n = (await q('select count(*)::int n from usuario_papel'))[0].n;
  if (n !== totalPapeis) falha(`VE_${n}_DE_${totalPapeis}`);
  return n;
});
for (const [nome, id] of [['pesquisador (17)', 17]]) {
  await caso(`${nome} vê só os próprios vínculos de papel`, 'OK', async () => {
    await como(id);
    const r = await q('select id_usuario from usuario_papel');
    if (r.length === 0) falha('NAO_VE_O_PROPRIO');
    if (r.some((x) => x.id_usuario !== id)) falha('VE_DE_OUTRO');
    return r.length;
  });
}
for (const [nome, id] of [['suporte (5)', 5], ['moderador (3)', 3]]) {
  await caso(`${nome} vê todos os vínculos de papel (atendimento)`, 'OK', async () => {
    await como(id);
    const n = (await q('select count(*)::int n from usuario_papel'))[0].n;
    if (n !== totalPapeis) falha(`VE_${n}_DE_${totalPapeis}`);
    return n;
  });
}

// ---- usuario_termo
const totalAceites = (await q('select count(*)::int n from usuario_termo'))[0].n;
await caso('suporte (5) vê todos os aceites de termo (atendimento)', 'OK', async () => {
  await como(5);
  const n = (await q('select count(*)::int n from usuario_termo'))[0].n;
  if (n !== totalAceites) falha(`VE_${n}_DE_${totalAceites}`);
  return n;
});
await caso('pesquisador (17) vê só os próprios aceites de termo', 'OK', async () => {
  await como(17);
  const r = await q('select id_usuario from usuario_termo');
  if (r.some((x) => x.id_usuario !== 17)) falha('VE_DE_OUTRO');
  return r.length;
});

await caso('anônimo não vê vínculo de papel nenhum', 'OK', async () => {
  await como(null);
  const n = (await q('select count(*)::int n from usuario_papel'))[0].n;
  if (n !== 0) falha('VE_' + n);
  return n;
});
await caso('tem_permissao continua certo com a policy nova (admin sim, pesquisador não)', 'OK', async () => {
  await como(1);
  const a = (await q(`select public.tem_permissao('papel_gerenciar') p`))[0].p;
  await db.query(`select set_config('app.id_usuario_atual','17',true)`);
  const b = (await q(`select public.tem_permissao('papel_gerenciar') p`))[0].p;
  if (a !== true || b !== false) falha(`ADMIN_${a}_PESQ_${b}`);
});
await caso('listar_papeis_usuario do próprio pesquisador continua devolvendo os papéis dele', 'OK', async () => {
  await como(17);
  const r = await q('select * from public.listar_papeis_usuario(17)');
  if (r.length === 0) falha('SEM_PAPEIS');
  return r.length;
});

// ---- dashboard
await caso('dashboard: admin (1) recebe as métricas', 'OK', async () => {
  await como(1);
  const r = (await q('select * from public.contar_metricas_dashboard()'))[0];
  if (r.total_papeis === undefined) falha('SEM_COLUNAS');
  return r.total_usuarios;
});
for (const [nome, id] of [['pesquisador (17)', 17], ['moderador (3)', 3], ['anônimo', null]]) {
  await caso(`dashboard: ${nome} é barrado (92011)`, 'ERRO 92011', async () => {
    await como(id);
    await q('select * from public.contar_metricas_dashboard()');
  });
}

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
