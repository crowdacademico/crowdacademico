// "Esperando há X dias" na fila de Aprovar Campanhas: campanha.enviado_aprovacao_em é carimbada pelo banco a cada
// envio ou reenvio (fn_carimba_envio_aprovacao), fica depois da aprovação e ninguém a escreve à mão.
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
const replica = (sql) => db.exec(`SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`);
const C = 6;
const DONO = (await q(`select id_usuario u from campanha where id_campanha = ${C}`))[0].u;
const ADMIN = 1;
const como = async (id) => { await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','${id}',true)`); };
const voltar = () => db.exec('RESET ROLE');
// campanha completa (orçamento = meta, 3 marcos, datas futuras) no estado pedido, com uma data antiga na coluna
const preparar = (status) => replica(`DELETE FROM historico_rejeicao WHERE id_campanha = ${C};
  DELETE FROM orcamento_campanha WHERE id_campanha = ${C}; DELETE FROM marco_cronograma WHERE id_campanha = ${C};
  UPDATE campanha SET status = '${status}', aprovado_em = NULL, id_admin = NULL, enviado_aprovacao_em = '2020-01-01',
    data_inicio = now() + interval '2 days', data_fim = now() + interval '32 days' WHERE id_campanha = ${C};
  INSERT INTO orcamento_campanha (id_campanha, categoria, valor) SELECT ${C}, 'Material', meta_financeira FROM campanha WHERE id_campanha = ${C};
  INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista) VALUES (${C}, 'M1', now() + interval '5 days'), (${C}, 'M2', now() + interval '10 days'), (${C}, 'M3', now() + interval '20 days');
  ${status === 'rejeitado' ? `INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa) VALUES (${C}, ${DONO}, 't', 1, 'j');` : ''}`);
const enviar = () => db.exec(`UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = ${C}`);
// 'agora' se a coluna é o momento desta transação, senão o valor como texto
const carimbo = async () => {
  await voltar();
  const [l] = await q(`select enviado_aprovacao_em = now() agora, enviado_aprovacao_em::date::text d from campanha where id_campanha = ${C}`);
  return l.agora ? 'agora' : l.d;
};

await caso('envio de rascunho carimba a data de entrada na fila', 'OK "agora"', async () => { await preparar('rascunho'); await como(DONO); await enviar(); return carimbo(); });
await caso('reenvio de rejeitada carimba de novo (conta a espera da versão nova)', 'OK "agora"', async () => { await preparar('rejeitado'); await como(DONO); await enviar(); return carimbo(); });
await caso('aprovação mantém a data (aprovado_em menos ela = tempo de avaliação)', 'OK "2020-01-01"', async () => {
  await preparar('aguardando_aprovacao'); await como(ADMIN);
  await db.exec(`UPDATE campanha SET status = 'ativo', aprovado_em = now(), id_admin = ${ADMIN} WHERE id_campanha = ${C}`);
  return carimbo();
});
await caso('rejeição mantém a data', 'OK "2020-01-01"', async () => {
  await preparar('aguardando_aprovacao'); await como(ADMIN);
  await db.exec(`INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa) VALUES (${C}, ${DONO}, 't', ${ADMIN}, 'j'); UPDATE campanha SET status = 'rejeitado' WHERE id_campanha = ${C}`);
  return carimbo();
});
// Na fila, o conteúdo não muda (91063), e a recusa também não mexe na data.
await caso('mudança de conteúdo na fila é recusada (91063) e não mexe na data', 'OK "2020-01-01"', async () => {
  await preparar('aguardando_aprovacao'); await como(DONO);
  await db.exec('SAVEPOINT antes_do_titulo');
  let codigo = null;
  try {
    await db.exec(`UPDATE campanha SET titulo = 'Outro título' WHERE id_campanha = ${C}`);
  } catch (erro) {
    codigo = erro.code;
  }
  await db.exec('ROLLBACK TO SAVEPOINT antes_do_titulo');
  if (codigo !== '91063') return 'esperava 91063, veio ' + codigo;
  return carimbo();
});
await caso('dono não escreve a data à mão (furar a fila): 42501', 'ERRO 42501', async () => {
  await preparar('aguardando_aprovacao'); await como(DONO);
  await db.exec(`UPDATE campanha SET enviado_aprovacao_em = '2019-01-01' WHERE id_campanha = ${C}`);
});
await caso('admin também não escreve a data à mão: 42501', 'ERRO 42501', async () => {
  await preparar('aguardando_aprovacao'); await como(ADMIN);
  await db.exec(`UPDATE campanha SET enviado_aprovacao_em = '2019-01-01' WHERE id_campanha = ${C}`);
});
const inserirComData = async () => {
  const [{ a }] = await q(`select id_area_conhecimento a from campanha where id_campanha = ${C}`);
  const [l] = await q(`INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira, enviado_aprovacao_em)
    VALUES (${DONO}, ${a}, 'Nova', 1000, '2019-01-01') RETURNING enviado_aprovacao_em e`);
  return l.e === null ? 'vazia' : String(l.e);
};
await caso('INSERT pelo Nest com a data: recusado na permissão (42501)', 'ERRO 42501', async () => { await como(DONO); return inserirComData(); });
await caso('INSERT por função com privilégio (sem trava de coluna): a trigger ignora a data', 'OK "vazia"', inserirComData);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
