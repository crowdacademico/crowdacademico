// Prazo de guarda das notificações: limpar_notificacoes_antigas() apaga os e-mails e avisos do sino já
// resolvidos (enviado, falhou, cancelado) mais velhos que configuracoes.notificacao_retencao_dias (180). Pendente nunca sai.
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
// Uma notificação de cada situação, com 200 dias e com 10 dias; o tipo_evento guarda a letra para conferir o que restou.
const semear = () => db.exec(`INSERT INTO notificacao (canal, email_destinatario, tipo_evento, status, criado_em) VALUES
  ('email','a@x.com','TESTE_a','enviado',  now() - interval '200 days'),
  ('email','b@x.com','TESTE_b','falhou',   now() - interval '200 days'),
  ('email','c@x.com','TESTE_c','cancelado',now() - interval '200 days'),
  ('email','d@x.com','TESTE_d','pendente', now() - interval '200 days'),
  ('email','e@x.com','TESTE_e','enviado',  now() - interval '10 days');
  INSERT INTO notificacao (id_usuario, canal, tipo_evento, status, criado_em)
  VALUES ((SELECT min(id_usuario) FROM usuario),'interna','TESTE_f','enviado', now() - interval '200 days')`);
const restam = async () => (await q(`select substr(tipo_evento,7) l from notificacao where tipo_evento like 'TESTE_%' order by 1`)).map((x) => x.l).join('');
const config = (v) => db.exec(`UPDATE configuracoes SET valor='${v}' WHERE chave='notificacao_retencao_dias'`);

await caso('seed: chave presente com 180, ativa, não pública, inteiro', 'OK', async () => {
  const r = (await q(`select valor, ativo, publica, tipo from configuracoes where chave='notificacao_retencao_dias'`))[0];
  if (r?.valor !== '180' || !r.ativo || r.publica || r.tipo !== 'inteiro') throw erro('SEED_' + JSON.stringify(r));
});
await caso('180 dias (como app_nestjs): apaga enviado, falhou, cancelado e o sino velhos; mantém pendente e o recente', 'OK', async () => {
  await semear(); await db.exec('SET LOCAL ROLE app_nestjs');
  const n = (await q(`select public.limpar_notificacoes_antigas() n`))[0].n;
  await db.exec('RESET ROLE');
  const r = await restam();
  if (n < 4 || r !== 'de') throw erro(`RESULT_${n}_${r}`);
  return { n, r };
});
await caso('deixa uma linha de rastro no log com quantidade e corte', 'OK', async () => {
  await semear(); await q(`select public.limpar_notificacoes_antigas()`);
  const t = (await q(`select operacao, identidade_registro i, dados_anteriores d, id_usuario_responsavel u from log_auditoria where tabela='notificacao' and operacao='DELETE' order by id_log desc limit 1`))[0];
  if (t?.operacao !== 'DELETE' || !t.d?.quantidade || t.d.dias_retencao !== 180 || !/^anteriores a \d{4}-\d{2}-\d{2}$/.test(t.i) || t.u !== null) throw erro('RASTRO_' + JSON.stringify(t));
});
await caso('segunda execução seguida não apaga nada', 'OK', async () => {
  await semear(); await q(`select public.limpar_notificacoes_antigas()`);
  const n2 = (await q(`select public.limpar_notificacoes_antigas() n`))[0].n;
  if (n2 !== 0) throw erro('SEGUNDA_' + n2);
});
await caso('valor 0 = guardar para sempre', 'OK', async () => {
  await semear(); await config('0');
  const n = (await q(`select public.limpar_notificacoes_antigas() n`))[0].n;
  if (n !== 0 || (await restam()) !== 'abcdef') throw erro('APAGOU_' + n);
});
await caso('5 dias: apaga também o enviado de 10 dias', 'OK', async () => {
  await semear(); await config('5');
  await q(`select public.limpar_notificacoes_antigas()`);
  const r = await restam(); if (r !== 'd') throw erro('RESTOU_' + r);
});
await caso('chave ausente volta ao padrão 180 do código', 'OK', async () => {
  await semear(); await db.exec(`DELETE FROM configuracoes WHERE chave='notificacao_retencao_dias'`);
  await q(`select public.limpar_notificacoes_antigas()`);
  const r = await restam(); if (r !== 'de') throw erro('RESTOU_' + r);
});
await caso('PUBLIC não executa a função (só app_nestjs)', 'OK', async () => {
  const r = (await q(`select has_function_privilege('public', 'public.limpar_notificacoes_antigas()', 'EXECUTE') p, has_function_privilege('app_nestjs', 'public.limpar_notificacoes_antigas()', 'EXECUTE') a`))[0];
  if (r.p || !r.a) throw erro('GRANT_' + JSON.stringify(r));
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
