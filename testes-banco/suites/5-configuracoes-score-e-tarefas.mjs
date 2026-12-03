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
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 170));
}
const q = async (s) => (await db.query(s)).rows;
const como = (id) => db.query(`select set_config('app.id_usuario_atual','${id}',true)`);
const replica = (sql) => db.exec(`SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`);
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };

// ---- índices
await caso('índices novos e antigos removidos', 'OK', async () => {
  const r = await q(`select indexname, indexdef from pg_indexes where schemaname='public' and indexname in ('idx_campanha_status','idx_campanha_usuario','idx_comentario_pesquisador','idx_historico_rejeicao_dono')`);
  const m = Object.fromEntries(r.map((x) => [x.indexname, x.indexdef]));
  if (m.idx_campanha_status) falha('STATUS_AINDA_EXISTE');
  if (!/\(id_usuario, status\)/.test(m.idx_campanha_usuario ?? '')) falha('CAMPANHA_USUARIO');
  if (!/\(id_pesquisador, criado_em\)/.test(m.idx_comentario_pesquisador ?? '')) falha('COMENTARIO');
  if (!m.idx_historico_rejeicao_dono) falha('HIST_DONO');
});

// ---- chave global
await caso('desativar chave global: barrado (23514)', 'ERRO 23514', () => db.exec(`UPDATE configuracoes SET ativo=FALSE WHERE chave='limite_endossos_campanha'`));
await caso('criar chave global já desativada: barrado (23514)', 'ERRO 23514', () => db.exec(`INSERT INTO configuracoes (id_usuario,chave,valor,tipo,descricao,ativo) VALUES (NULL,'x_teste','1','inteiro','t',FALSE)`));
await caso('chave pessoal pode ser desativada', 'OK', async () => {
  await db.exec(`INSERT INTO configuracoes (id_usuario,chave,valor,tipo,descricao) VALUES (17,'pref_teste','1','inteiro','t')`);
  await db.exec(`UPDATE configuracoes SET ativo=FALSE WHERE chave='pref_teste'`);
});
await caso('admin (app_nestjs) NÃO apaga chave global', 'OK', async () => {
  await db.exec('SET LOCAL ROLE app_nestjs'); await como(1);
  const r = await db.query(`DELETE FROM configuracoes WHERE chave='limite_endossos_campanha'`);
  if (r.affectedRows !== 0) falha('APAGOU_' + r.affectedRows);
});
await caso('dono (app_nestjs) apaga a própria configuração pessoal', 'OK', async () => {
  await db.exec(`INSERT INTO configuracoes (id_usuario,chave,valor,tipo,descricao) VALUES (17,'pref_teste','1','inteiro','t')`);
  await db.exec('SET LOCAL ROLE app_nestjs'); await como(17);
  const r = await db.query(`DELETE FROM configuracoes WHERE chave='pref_teste'`);
  if (r.affectedRows !== 1) falha('NAO_APAGOU_' + r.affectedRows);
});
await caso('admin ainda altera o VALOR de chave global', 'OK', async () => {
  await db.exec('SET LOCAL ROLE app_nestjs'); await como(1);
  const r = await db.query(`UPDATE configuracoes SET valor='5' WHERE chave='limite_endossos_campanha'`);
  if (r.affectedRows !== 1) falha('NAO_ALTEROU');
});

// ---- seed
await caso('seed: nenhuma campanha sucesso abaixo da meta', 'OK', async () => {
  const n = (await q(`select count(*)::int n from campanha where status='sucesso' and valor_bruto_arrecadado < meta_financeira`))[0].n;
  if (n !== 0) falha('INCOERENTES_' + n);
});

// ---- dashboard
await caso('dashboard (app_nestjs) devolve campanhas_para_revisao_score', 'OK', async () => {
  await db.exec('SET LOCAL ROLE app_nestjs'); await como(1);
  const r = (await q(`select * from public.contar_metricas_dashboard()`))[0];
  if (!('campanhas_para_revisao_score' in r) || r.total_papeis === undefined) falha('COLUNAS_' + Object.keys(r));
  return r.campanhas_para_revisao_score;
});
await caso('dashboard conta só a fila com pesquisador abaixo do mínimo', 'OK', async () => {
  await como(1);
  await replica(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13; UPDATE perfil_pesquisador SET score_atual=0 WHERE id_usuario=(SELECT id_usuario FROM campanha WHERE id_campanha=13)`);
  const baixo = (await q(`select campanhas_para_revisao_score n from public.contar_metricas_dashboard()`))[0].n;
  await replica(`UPDATE perfil_pesquisador SET score_atual=100 WHERE id_usuario=(SELECT id_usuario FROM campanha WHERE id_campanha=13)`);
  const alto = (await q(`select campanhas_para_revisao_score n from public.contar_metricas_dashboard()`))[0].n;
  if (baixo - alto !== 1) falha(`DIF_${baixo}_${alto}`);
  return { baixo, alto };
});

// ---- recálculo de score mais estreito (sentinela: calculado_em antigo; recalcular grava NOW())
const sentinela = (id) => replica(`UPDATE score_pesquisador SET calculado_em='2000-01-01' WHERE id_usuario=${id}`);
const recalculou = async (id) => (await q(`select bool_or(calculado_em > '2001-01-01') r from score_pesquisador where id_usuario=${id}`))[0].r;
const donoRascunho = async () => (await q(`select id_usuario u from campanha where id_campanha=13`))[0].u;
await caso('sentinela funciona: mudar a data de fim recalcula', 'OK', async () => {
  const u = await donoRascunho(); await sentinela(u);
  await db.exec(`UPDATE campanha SET data_fim=now() + interval '40 days' WHERE id_campanha=13`);
  if (!(await recalculou(u))) falha('NAO_RECALCULOU_COM_MUDANCA_DE_DATA');
});
await caso('apagar rascunho NÃO recalcula', 'OK', async () => {
  const u = await donoRascunho();
  await replica(`DELETE FROM denuncia WHERE id_campanha_alvo=13; DELETE FROM solicitacao_encerramento WHERE id_campanha=13`);
  await sentinela(u);
  await db.exec(`DELETE FROM campanha WHERE id_campanha=13 AND status='rascunho'`);
  if (await recalculou(u)) falha('RECALCULOU_EM_RASCUNHO');
});
await caso('apagar campanha rejeitada recalcula', 'OK', async () => {
  const u = await donoRascunho();
  await replica(`DELETE FROM denuncia WHERE id_campanha_alvo=13; DELETE FROM solicitacao_encerramento WHERE id_campanha=13; UPDATE campanha SET status='rejeitado' WHERE id_campanha=13`);
  await sentinela(u);
  await db.exec(`DELETE FROM campanha WHERE id_campanha=13`);
  if (!(await recalculou(u))) falha('NAO_RECALCULOU_REJEITADA');
});
await caso('criar rascunho NÃO recalcula', 'OK', async () => {
  const u = await donoRascunho(); await sentinela(u);
  await db.exec(`INSERT INTO campanha (id_usuario,id_area_conhecimento,titulo,modelo,meta_financeira,status) SELECT id_usuario,id_area_conhecimento,'novo rascunho','all-or-nothing',1000,'rascunho' FROM campanha WHERE id_campanha=13`);
  if (await recalculou(u)) falha('RECALCULOU_INSERT_RASCUNHO');
});
await caso('editar texto de atualização NÃO recalcula; mudar ativo recalcula', 'OK', async () => {
  const a = (await q(`select a.id_atualizacao id, c.id_usuario u from atualizacao_campanha a join campanha c using (id_campanha) order by 1 limit 1`))[0];
  await sentinela(a.u);
  await db.exec(`UPDATE atualizacao_campanha SET titulo='outro titulo' WHERE id_atualizacao=${a.id}`);
  if (await recalculou(a.u)) falha('RECALCULOU_TEXTO');
  await db.exec(`UPDATE atualizacao_campanha SET ativo=NOT ativo, motivo_moderacao='teste' WHERE id_atualizacao=${a.id}`);
  if (!(await recalculou(a.u))) falha('NAO_RECALCULOU_ATIVO');
});
await caso('mudar rótulo de link NÃO recalcula; apagar link recalcula', 'OK', async () => {
  const l = (await q(`select id_link_academico id, id_usuario u from link_academico order by 1 limit 1`))[0];
  await sentinela(l.u);
  await db.exec(`UPDATE link_academico SET rotulo='meu rotulo' WHERE id_link_academico=${l.id}`);
  if (await recalculou(l.u)) falha('RECALCULOU_ROTULO');
  await db.exec(`DELETE FROM link_academico WHERE id_link_academico=${l.id}`);
  if (!(await recalculou(l.u))) falha('NAO_RECALCULOU_DELETE');
});
// ---- job de expirar rascunho: tolerante linha a linha
await caso('expirar rascunho: apaga o velho sem filhos e NAO cai por causa do velho com denúncia (campanha 13, denúncia criada aqui)', 'OK', async () => {
  // O seed não tem denúncia em rascunho (o sistema não deixa): a trava do job é defensiva, então o teste cria uma.
  await replica(`INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo) SELECT 13, 13, min(id_motivo) FROM motivo_denuncia WHERE tipo = 'campanha'; INSERT INTO campanha (id_usuario,id_area_conhecimento,titulo,modelo,meta_financeira,status,criado_em) SELECT id_usuario,id_area_conhecimento,'velho sem filhos','all-or-nothing',1000,'rascunho', now() - interval '30 days' FROM campanha WHERE id_campanha=13; UPDATE campanha SET criado_em = now() - interval '30 days' WHERE id_campanha=13`);
  const n = (await q(`select public.expirar_campanhas_rascunho() n`))[0].n;
  const rascunho = (await q(`select count(*)::int c from campanha where id_campanha=13`))[0].c;
  const velho = (await q(`select count(*)::int c from campanha where titulo='velho sem filhos'`))[0].c;
  if (velho !== 0 || rascunho !== 1 || n < 1) falha('RESULT_' + n + '_' + rascunho + '_' + velho);
  return { n };
});
console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
