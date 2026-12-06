// INSERT em usuario só nas colunas que o cadastro envia (DOCUMENTACAO_BD.md [06-D-10]). Roda como app_nestjs, nunca como postgres.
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
  try { const v = await fn(); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 170));
}
const q = async (s) => (await db.query(s)).rows;
const comoApp = async (id) => { await db.exec('SET LOCAL ROLE app_nestjs'); if (id !== null) await db.query(`select set_config('app.id_usuario_atual','${id}',true)`); };
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };
const HASH = '$2b$10$t/InWEsjsIoCpA9uz/E4F.hc37lCZLvpjzp3YUJui7J9fiVhyPbjG';

await caso('cadastro anônimo com as 4 colunas do cadastro funciona e o resto nasce do DEFAULT', 'OK', async () => {
  await comoApp(null);
  const r = (await q(`INSERT INTO usuario (nome, email, senha_hash, id_imagem_perfil) VALUES ('Teste Grant','grant@teste.com','${HASH}',NULL) RETURNING id_usuario, email_verificado, deletado, tentativas_login_falhas`))[0];
  if (r.email_verificado !== false || r.deletado !== false || r.tentativas_login_falhas !== 0) falha('DEFAULTS_' + JSON.stringify(r));
  return r.id_usuario;
});
await caso('criação pelo admin (mesmo INSERT, com usuário na sessão) funciona', 'OK', async () => {
  await comoApp(1);
  await q(`INSERT INTO usuario (nome, email, senha_hash) VALUES ('Criado pelo admin','admin-criou@teste.com','${HASH}') RETURNING id_usuario`);
});
for (const [col, val] of [['email_verificado', 'TRUE'], ['deletado', 'TRUE'], ['tentativas_login_falhas', '9'], ['bloqueado_ate', "now() + interval '1 day'"], ['ultimo_login_em', 'now()'], ['suspenso_ate', "now() + interval '1 day'"], ['motivo_suspensao', "'x'"], ['suspenso_por', '1'], ['criado_em', "'2000-01-01'"], ['deletado_por', '1']]) {
  await caso(`INSERT com ${col} preenchido é barrado (42501)`, 'ERRO 42501', async () => {
    await comoApp(null);
    await q(`INSERT INTO usuario (nome, email, senha_hash, ${col}) VALUES ('X','x-${col}@teste.com','${HASH}', ${val})`);
  });
}
await caso('INSERT escolhendo o id_usuario é barrado (42501)', 'ERRO 42501', async () => {
  await comoApp(null);
  await q(`INSERT INTO usuario (id_usuario, nome, email, senha_hash) VALUES (99999,'X','x-id@teste.com','${HASH}')`);
});
await caso('privilégio de INSERT em usuario é só por coluna (nada de INSERT na tabela inteira)', 'OK', async () => {
  const cols = (await q(`SELECT string_agg(column_name, ',' ORDER BY column_name) c FROM information_schema.column_privileges WHERE table_name='usuario' AND grantee='app_nestjs' AND privilege_type='INSERT'`))[0].c;
  if (cols !== 'email,id_imagem_perfil,nome,senha_hash') falha('COLUNAS_' + cols);
  return cols;
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
