// Teto do link de redefinição de senha (RF-007: no máximo 1 hora). fn_valida_faixa_configuracoes() só
// deixa recuperacao_senha_minutos_validade ser um inteiro de 1 a 60; fora disso, erro 90043. Outras chaves não mudam.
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
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 160));
}
const q = async (s) => (await db.query(s)).rows;
const erro = (code) => Object.assign(new Error(), { code });
const CHAVE = 'recuperacao_senha_minutos_validade';
const gravar = (v) => db.exec(`UPDATE configuracoes SET valor=${v === null ? 'NULL' : `'${v}'`} WHERE chave='${CHAVE}' AND id_usuario IS NULL`);
// O seed cria o administrador como a conta 1 (o mesmo que a suíte 67 usa).
const admin = async () => 1;

await caso('seed: padrão 30, inteiro, ativo', 'OK', async () => {
  const r = (await q(`select valor, tipo, ativo from configuracoes where chave='${CHAVE}'`))[0];
  if (r?.valor !== '30' || r.tipo !== 'inteiro' || !r.ativo) throw erro('SEED_' + JSON.stringify(r));
});
await caso('60 (o teto) é aceito', 'OK', () => gravar('60'));
await caso('1 (o piso) é aceito', 'OK', () => gravar('1'));
await caso('45 é aceito', 'OK', () => gravar('45'));
await caso('61 é recusado', 'ERRO 90043', () => gravar('61'));
await caso('120 é recusado', 'ERRO 90043', () => gravar('120'));
await caso('0 é recusado (o link nasceria vencido)', 'ERRO 90043', () => gravar('0'));
await caso('texto é recusado', 'ERRO 90043', () => gravar('meia hora'));
await caso('decimal é recusado', 'ERRO 90043', () => gravar('30.5'));
await caso('NULL é recusado', 'ERRO 90043', () => gravar(null));
await caso('a mensagem diz a faixa e o motivo, e o DETAIL traz chave, mínimo e máximo', 'OK', async () => {
  try { await gravar('90'); } catch (e) {
    const d = JSON.parse(e.detail ?? '{}');
    if (!/entre 1 e 60/.test(e.message) || !/no máximo 1 hora/.test(e.message) || d.chave !== CHAVE || d.minimo !== 1 || d.maximo !== 60) throw erro('MSG_' + e.message + '_' + e.detail);
    return 'ok';
  }
  throw erro('NAO_RECUSOU');
});
await caso('o administrador, pelo app (app_nestjs com sessão), também é barrado em 61', 'ERRO 90043', async () => {
  const id = await admin();
  await db.exec(`SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '${id}', true)`);
  await gravar('61');
});
await caso('o administrador, pelo app, grava 50', 'OK', async () => {
  const id = await admin();
  await db.exec(`SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '${id}', true)`);
  await gravar('50');
  await db.exec('RESET ROLE');
  const v = (await q(`select valor from configuracoes where chave='${CHAVE}'`))[0].valor;
  if (v !== '50') throw erro('VALOR_' + v);
});
await caso('inserir a chave de novo com valor fora da faixa é recusado', 'ERRO 90043', async () => {
  await db.exec(`DELETE FROM configuracoes WHERE chave='${CHAVE}'`);
  await db.exec(`INSERT INTO configuracoes (id_usuario, chave, valor, tipo, ativo, publica) VALUES (NULL, '${CHAVE}', '75', 'inteiro', TRUE, FALSE)`);
});
await caso('mudar só a descrição de uma linha válida continua livre', 'OK', () => db.exec(`UPDATE configuracoes SET descricao='teste' WHERE chave='${CHAVE}'`));
await caso('outras chaves inteiras não têm a faixa (verificacao_email_horas_validade = 500)', 'OK', () =>
  db.exec(`UPDATE configuracoes SET valor='500' WHERE chave='verificacao_email_horas_validade'`));
console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
