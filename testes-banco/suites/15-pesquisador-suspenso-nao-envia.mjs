// 92009: pesquisador suspenso não envia nem reenvia campanha para aprovação (fn_valida_transicao_campanha).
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
const como = async (id) => { await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','${id}',true)`); };
// campanha completa (orçamento = meta, 3 marcos, datas futuras) no estado pedido
const preparar = (status) => replica(`DELETE FROM historico_rejeicao WHERE id_campanha = ${C};
  DELETE FROM orcamento_campanha WHERE id_campanha = ${C}; DELETE FROM marco_cronograma WHERE id_campanha = ${C};
  UPDATE campanha SET status = '${status}', data_inicio = now() + interval '2 days', data_fim = now() + interval '32 days' WHERE id_campanha = ${C};
  INSERT INTO orcamento_campanha (id_campanha, categoria, valor) SELECT ${C}, 'Material', meta_financeira FROM campanha WHERE id_campanha = ${C};
  INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista) VALUES (${C}, 'M1', now() + interval '5 days'), (${C}, 'M2', now() + interval '10 days'), (${C}, 'M3', now() + interval '20 days');
  ${status === 'rejeitado' ? `INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa) VALUES (${C}, ${DONO}, 't', 1, 'j');` : ''}`);
// Situação e data juntas (CK_PERFIL_PESQUISADOR_STATUS_SUSPENSAO, 01): suspenso sempre com data e motivo.
const suspender = () => replica(`UPDATE perfil_pesquisador SET status_pesquisador = 'suspenso', suspenso_ate = now() + interval '10 days', motivo_suspensao = 'teste' WHERE id_usuario = ${DONO}`);
const enviar = () => db.exec(`UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = ${C}`);

await caso('controle: pesquisador ativo envia o rascunho completo', 'OK', async () => { await preparar('rascunho'); await como(DONO); await enviar(); });
await caso('pesquisador suspenso tenta enviar o rascunho: 92009', 'ERRO 92009', async () => { await preparar('rascunho'); await suspender(); await como(DONO); await enviar(); });
await caso('pesquisador suspenso tenta reenviar a rejeitada: 92009', 'ERRO 92009', async () => { await preparar('rejeitado'); await suspender(); await como(DONO); await enviar(); });
await caso('suspensão feita pela função suspender_pesquisador (admin) também barra o envio do dono', 'ERRO 92009', async () => {
  await preparar('rascunho');
  await como(1);
  await db.exec(`SELECT public.suspender_pesquisador(${DONO}, now() + interval '10 days', 'teste 92009')`);
  await db.exec(`SELECT set_config('app.id_usuario_atual','${DONO}',true)`);
  await enviar();
});
await caso('reativado o pesquisador, o envio volta a funcionar', 'OK', async () => {
  await preparar('rascunho'); await suspender();
  await replica(`UPDATE perfil_pesquisador SET status_pesquisador = 'ativo', suspenso_ate = NULL, motivo_suspensao = NULL WHERE id_usuario = ${DONO}`);
  await como(DONO); await enviar();
});
await caso('admin com campanha_editar continua podendo enviar a campanha de um pesquisador suspenso (caminho de suporte)', 'OK', async () => {
  await preparar('rascunho'); await suspender(); await como(1); await enviar();
});
await caso('a mensagem do erro é a documentada', 'OK', async () => {
  await preparar('rascunho'); await suspender(); await como(DONO);
  await db.exec('SAVEPOINT s1');
  try { await enviar(); } catch (e) { await db.exec('ROLLBACK TO SAVEPOINT s1'); if (!/Pesquisador suspenso não pode enviar campanha para aprovação/.test(e.message)) throw Object.assign(new Error(), { code: 'MSG_' + e.message }); return e.code; }
  throw Object.assign(new Error(), { code: 'NAO_BARROU' });
});
await caso('situação e data andam juntas: suspenso sem data é recusado', 'ERRO 23514', async () => {
  await replica(`UPDATE perfil_pesquisador SET status_pesquisador = 'suspenso' WHERE id_usuario = ${DONO}`);
});
await caso('situação e data andam juntas: ativo com data é recusado', 'ERRO 23514', async () => {
  await replica(`UPDATE perfil_pesquisador SET suspenso_ate = now() + interval '1 day', motivo_suspensao = 'x' WHERE id_usuario = ${DONO}`);
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
