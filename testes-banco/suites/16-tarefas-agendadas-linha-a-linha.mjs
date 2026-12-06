// Tarefas agendadas do banco processam uma linha por vez (DOCUMENTACAO_BD.md [05-K-2-E]): uma linha recusada não derruba as outras.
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
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message) + ' ' + (process.env.DEPURAR ? e.message : ''); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 170));
}
const q = async (s) => (await db.query(s)).rows;
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };
const replica = (sql) => db.exec(`SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`);
const igual = (a, b, c) => { if (JSON.stringify(a) !== JSON.stringify(b)) falha(c + '_' + JSON.stringify(a) + '_vs_' + JSON.stringify(b)); };

// duas campanhas quaisquer; para a expiração das rejeitadas os filhos que impedem o DELETE são removidos no próprio caso
const [X, Y] = (await q(`SELECT id_campanha i FROM campanha ORDER BY id_campanha LIMIT 2`)).map((r) => r.i);
// Em modo replica o banco não apaga em cascata: os filhos saem à mão, antes das contribuições.
const semFilhos = () => replica(`DELETE FROM denuncia WHERE id_campanha_alvo IN (${X}, ${Y}); DELETE FROM contribuicao WHERE id_campanha IN (${X}, ${Y}); DELETE FROM repasse WHERE id_campanha IN (${X}, ${Y}); DELETE FROM solicitacao_encerramento WHERE id_campanha IN (${X}, ${Y})`);
const [PX, PY] = (await q(`SELECT id_usuario i FROM perfil_pesquisador ORDER BY id_usuario LIMIT 2`)).map((r) => r.i);
const veneno = (tabela, evento, condicao) => db.exec(`CREATE OR REPLACE FUNCTION zz_recusa() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'linha recusada de propósito' USING ERRCODE = '91999'; END; $$;
  CREATE TRIGGER zz_recusa BEFORE ${evento} ON ${tabela} FOR EACH ROW WHEN (${condicao}) EXECUTE FUNCTION zz_recusa();`);
const status = async (i) => (await q(`select status::text s from campanha where id_campanha = ${i}`))[0]?.s ?? 'apagada';

// ---- encerrar_campanhas_vencidas (o seed já tem outras campanhas ativas com prazo vencido; a contagem esperada as inclui)
const elegiveis = async () => (await q(`select count(*)::int n from campanha where status = 'ativo' and data_fim is not null and data_fim <= now()`))[0].n;
const vencidas = () => replica(`UPDATE campanha SET status = 'ativo', aprovado_em = now() - interval '40 days', data_inicio = now() - interval '35 days', data_fim = now() - interval '1 day', valor_bruto_arrecadado = 0 WHERE id_campanha IN (${X}, ${Y})`);
await caso('encerrar: duas campanhas vencidas viram nao_atingido e o retorno é 2', 'OK', async () => {
  await vencidas(); const total = await elegiveis(); const n = (await q('select public.encerrar_campanhas_vencidas() n'))[0].n;
  igual([n, await status(X), await status(Y)], [total, 'nao_atingido', 'nao_atingido'], 'RESULTADO');
});
await caso('encerrar: uma campanha recusada por trigger não impede a outra (retorno 1, a recusada continua ativa)', 'OK', async () => {
  await vencidas(); const total = await elegiveis(); await veneno('campanha', 'UPDATE', `NEW.id_campanha = ${X}`);
  const n = (await q('select public.encerrar_campanhas_vencidas() n'))[0].n;
  igual([n, await status(X), await status(Y)], [total - 1, 'ativo', 'nao_atingido'], 'RESULTADO');
});

// ---- expirar_campanhas_rejeitadas
const rejeitadas = async () => { await semFilhos(); await replica(`UPDATE campanha SET status = 'rejeitado' WHERE id_campanha IN (${X}, ${Y});
  DELETE FROM historico_rejeicao WHERE id_campanha IN (${X}, ${Y});
  INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa, rejeitado_em)
  SELECT id_campanha, id_usuario, 't', 1, 'j', now() - interval '45 days' FROM campanha WHERE id_campanha IN (${X}, ${Y})`); };
await caso('rejeitadas: duas com prazo vencido são apagadas e o retorno é 2', 'OK', async () => {
  await rejeitadas(); const n = (await q('select public.expirar_campanhas_rejeitadas() n'))[0].n;
  igual([n, await status(X), await status(Y)], [2, 'apagada', 'apagada'], 'RESULTADO');
});
await caso('rejeitadas: uma recusada por trigger de DELETE não impede a outra (retorno 1)', 'OK', async () => {
  await rejeitadas(); await veneno('campanha', 'DELETE', `OLD.id_campanha = ${X}`);
  const n = (await q('select public.expirar_campanhas_rejeitadas() n'))[0].n;
  igual([n, await status(X), await status(Y)], [1, 'rejeitado', 'apagada'], 'RESULTADO');
});

// ---- reativar_pesquisadores_vencidos
const suspensos = () => replica(`UPDATE perfil_pesquisador SET status_pesquisador = 'suspenso', suspenso_ate = now() - interval '1 hour', motivo_suspensao = 'teste', suspenso_por = 1 WHERE id_usuario IN (${PX}, ${PY})`);
const st = async (i) => (await q(`select status_pesquisador::text s from perfil_pesquisador where id_usuario = ${i}`))[0].s;
await caso('reativar: dois suspensos com prazo vencido voltam a ativo e o retorno é 2', 'OK', async () => {
  await suspensos(); const n = (await q('select public.reativar_pesquisadores_vencidos() n'))[0].n;
  igual([n, await st(PX), await st(PY)], [2, 'ativo', 'ativo'], 'RESULTADO');
});
await caso('reativar: um pesquisador recusado por trigger não impede o outro (retorno 1)', 'OK', async () => {
  await suspensos(); await veneno('perfil_pesquisador', 'UPDATE', `NEW.id_usuario = ${PX}`);
  const n = (await q('select public.reativar_pesquisadores_vencidos() n'))[0].n;
  igual([n, await st(PX), await st(PY)], [1, 'suspenso', 'ativo'], 'RESULTADO');
});
await caso('reativar: suspensão que ainda não venceu continua suspensa', 'OK', async () => {
  await replica(`UPDATE perfil_pesquisador SET status_pesquisador = 'suspenso', suspenso_ate = now() + interval '5 days', motivo_suspensao = 'teste', suspenso_por = 1 WHERE id_usuario = ${PX}`);
  const n = (await q('select public.reativar_pesquisadores_vencidos() n'))[0].n;
  igual([n, await st(PX)], [0, 'suspenso'], 'RESULTADO');
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
