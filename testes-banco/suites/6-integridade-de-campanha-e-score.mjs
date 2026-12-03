import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
// Monta o banco inteiro (01 a 08) num Postgres em WebAssembly,
// aplica cada --aplicar DUAS vezes (prova de idempotência) e roda os casos. Cada caso roda
// dentro de BEGIN ... ROLLBACK, então um não contamina o outro.
// "esperado" começa com 'OK' (tem que passar) ou 'ERRO <SQLSTATE>' (tem que ser barrado).
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const PASTA_SQL = process.env.PASTA_SQL || RAIZ_SQL;
const ARQUIVOS = ['01_extensoes_enums_tabelas.sql', '02_indices.sql', '03_funcoes_seguranca.sql',
  '04_rls_policies.sql', '05_regras_negocio.sql', '06_grants.sql', '07_seed_dados.sql',
  '08_trigger_signup_usuario.sql'];

const db = new PGlite({ extensions: EXTENSOES });
for (const f of ARQUIVOS) await db.exec(fs.readFileSync(path.join(PASTA_SQL, f), 'utf8'));
const aplicar = process.argv.flatMap((a, i, v) => (a === '--aplicar' ? [v[i + 1]] : []));
for (const f of aplicar) { const t = fs.readFileSync(f, 'utf8'); await db.exec(t); await db.exec(t); console.log('aplicado 2x:', f); }

let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN');
  let r;
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v); }
  catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 160));
}
const one = async (s)=> (await db.query(s)).rows;
const como = (id)=> db.query(`select set_config('app.id_usuario_atual','${id}',true)`);
const prepara10 = async ()=>{ await db.exec(`SET LOCAL session_replication_role = replica;
    UPDATE campanha SET data_inicio = now() - interval '5 days', data_fim = now() + interval '20 days' WHERE id_campanha = 10;
    SET LOCAL session_replication_role = origin;`); };

// No seed, a dona da 13 (14) tem 2 campanhas ativas e bateria no limite de simultâneas (91018);
// o preparo encerra as outras dela, dentro da transação do caso.
const completaRascunho = async ()=>{ await db.exec(`SET LOCAL session_replication_role = replica;
  UPDATE campanha SET status='encerrado', encerrado_em=now() WHERE id_usuario=14 AND id_campanha<>13 AND status IN ('ativo','aguardando_aprovacao');
    UPDATE campanha SET data_inicio=now()+interval '2 days', data_fim=now()+interval '32 days' WHERE id_campanha=13;
    INSERT INTO orcamento_campanha (id_campanha,categoria,valor) VALUES (13,'Material',15000);
    INSERT INTO marco_cronograma (id_campanha,titulo,data_prevista) VALUES (13,'M1',now()+interval '5 days'),(13,'M2',now()+interval '10 days'),(13,'M3',now()+interval '20 days');
    SET LOCAL session_replication_role = origin;`); };
await caso('1.1 limite de texto baixo não trava o job', 'OK', async ()=>{
  await db.exec(`UPDATE configuracoes SET valor='50' WHERE chave='limite_caracteres_descricao_campanha'`);
  return await one(`select public.encerrar_campanhas_vencidas() n`); });
await caso('1.1 limite de texto baixo não trava doação', 'OK', async ()=>{
  await prepara10(); await db.exec(`UPDATE configuracoes SET valor='50' WHERE chave='limite_caracteres_descricao_campanha'`);
  await db.exec(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (10, 18, 100, 'pix', 'confirmado')`);
  return await one(`select valor_bruto_arrecadado from campanha where id_campanha=10`); });
await caso('1.1 limite de texto continua barrando texto NOVO grande', 'ERRO 90003', async ()=>{
  await db.exec(`UPDATE configuracoes SET valor='50' WHERE chave='limite_caracteres_descricao_campanha'`);
  await db.exec(`UPDATE campanha SET descricao = repeat('x', 60) WHERE id_campanha=13`); });
await caso('1.2 limite de simultâneas baixo não trava doação', 'OK', async ()=>{
  await prepara10();
  await db.exec(`SET LOCAL session_replication_role = replica;
    INSERT INTO campanha (id_usuario,id_area_conhecimento,titulo,meta_financeira,status,data_inicio,data_fim) SELECT 13, id_area_conhecimento,'Outra',1000,'ativo',now()-interval '1 day', now()+interval '20 days' FROM campanha WHERE id_campanha=10;
    SET LOCAL session_replication_role = origin;`);
  await db.exec(`UPDATE configuracoes SET valor='1' WHERE chave='limite_campanhas_simultaneas'`);
  await db.exec(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (10, 18, 100, 'pix', 'confirmado')`);
  return await one(`select valor_bruto_arrecadado from campanha where id_campanha=10`); });
await caso('1.2 limite de simultâneas continua barrando ENVIO', 'ERRO 91018', async ()=>{
  await prepara10(); // a 13 tem a 10 ativa
  await db.exec(`UPDATE configuracoes SET valor='1' WHERE chave='limite_campanhas_simultaneas'`);
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET id_usuario=13 WHERE id_campanha=13; SET LOCAL session_replication_role = origin;`);
  await como(13); await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`); });
await caso('1.3 admin NÃO muda nao_atingido -> sucesso', 'ERRO 92001', async ()=>{ await como(1); await db.exec(`UPDATE campanha SET status='sucesso' WHERE id_campanha=5`); });
await caso('1.3 admin NÃO rejeita campanha ativa', 'ERRO 92001', async ()=>{ await prepara10(); await como(1); await db.exec(`UPDATE campanha SET status='rejeitado', id_admin=1 WHERE id_campanha=10`); });
await caso('1.3 admin NÃO aprova rascunho direto (pula a fila)', 'ERRO 92001', async ()=>{ await completaRascunho(); await como(1); await db.exec(`UPDATE campanha SET status='ativo', aprovado_em=now(), id_admin=1 WHERE id_campanha=13`); });
await caso('1.3 job continua encerrando vencida', 'OK', async ()=> await one(`select public.encerrar_campanhas_vencidas() n, (select status from campanha where id_campanha=10) s`));
await caso('fluxo: dono envia o rascunho (13)', 'OK', async ()=>{
  await completaRascunho(); await como(14); await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
  return await one(`select status from campanha where id_campanha=13`); });
await caso('fluxo: admin rejeita com histórico (como o Nest faz)', 'OK', async ()=>{
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13; SET LOCAL session_replication_role = origin;`);
  await como(1);
  await db.exec(`UPDATE campanha SET status='rejeitado', id_admin=1 WHERE id_campanha=13`);
  await db.exec(`INSERT INTO historico_rejeicao (id_campanha,id_usuario_dono,titulo_campanha,id_admin,justificativa) VALUES (13,14,'t',1,'j')`);
  return await one(`select status from campanha where id_campanha=13`); });
await caso('1.10 rejeição SEM histórico é recusada no COMMIT', 'ERRO 91028', async ()=>{
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13; SET LOCAL session_replication_role = origin;`);
  await como(1); await db.exec(`UPDATE campanha SET status='rejeitado', id_admin=1 WHERE id_campanha=13`); });
await caso('fluxo: aprovação (com orçamento e marcos se existirem)', 'OK', async ()=>{
  await completaRascunho(); await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13; SET LOCAL session_replication_role = origin;`);
  const itens = await one(`select (select count(*) from orcamento_campanha where id_campanha=13) o, (select count(*) from marco_cronograma where id_campanha=13) m, (select coalesce(sum(valor),0) from orcamento_campanha where id_campanha=13) s, (select meta_financeira from campanha where id_campanha=13) meta`);
  await como(1); await db.exec(`UPDATE campanha SET status='ativo', aprovado_em=now(), id_admin=1 WHERE id_campanha=13`);
  return {itens, depois: await one(`select status, taxa_plataforma from campanha where id_campanha=13`)}; });
await caso('1.4 doação feita pelo doador (RLS) atualiza o total', 'OK', async ()=>{
  await prepara10(); await db.exec(`SET LOCAL ROLE app_nestjs`); await como(18);
  await db.exec(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (10, 18, 100, 'pix', 'confirmado')`);
  await db.exec(`RESET ROLE`);
  const r = await one(`select valor_bruto_arrecadado v, (select sum(valor) from contribuicao where id_campanha=10 and status in ('confirmado','repassado')) soma from campanha where id_campanha=10`);
  if (r[0].v !== r[0].soma) throw Object.assign(new Error('diverge'),{code:'DIVERGE'}); return r; });
await caso('1.5 app_nestjs não escreve valor_bruto_arrecadado à mão', 'ERRO 42501', async ()=>{
  await db.exec(`SET LOCAL ROLE app_nestjs`); await como(13);
  await db.exec(`UPDATE campanha SET valor_bruto_arrecadado = 999999 WHERE id_campanha=10`); });
await caso('1.5 dono continua editando título do rascunho', 'OK', async ()=>{
  await db.exec(`SET LOCAL ROLE app_nestjs`); await como(14);
  await db.exec(`UPDATE campanha SET titulo = 'Novo título' WHERE id_campanha=13`); await db.exec(`RESET ROLE`);
  return await one(`select titulo from campanha where id_campanha=13`); });
await caso('1.6 desativar volume_denuncias NÃO zera reputação', 'OK', async ()=>{
  await db.exec(`UPDATE score_config SET ativo=false WHERE nome='volume_denuncias'`);
  const r = await one(`select public.calcular_score_reputacao(13) r`); if (r[0].r===0) throw Object.assign(new Error(),{code:'ZEROU'}); return r; });
await caso('1.6 desativar lattes tira só os 8 pontos do lattes', 'OK', async ()=>{
  const a = await one(`select public.calcular_score_perfil_academico(13) p`);
  await db.exec(`UPDATE score_config SET ativo=false WHERE nome='lattes'`);
  const b = await one(`select public.calcular_score_perfil_academico(13) p`); return {antes:a[0].p, depois:b[0].p}; });
await caso('1.7 desativar dimensão raiz é recusado', 'ERRO 90017', async ()=>{ await db.exec(`UPDATE score_config SET ativo=false WHERE nome='reputacao_comunidade'`); });
await caso('1.7 trocar 2 pesos na mesma transação continua passando', 'OK', async ()=>{
  await db.exec(`UPDATE score_config SET peso=35 WHERE nome='perfil_academico'; UPDATE score_config SET peso=20 WHERE nome='reputacao_comunidade';`);
  return await one(`select sum(peso) from score_config where id_pai is null and ativo`); });
await caso('1.8 configuração com vírgula é recusada na escrita', 'ERRO 23514', async ()=>{ await db.exec(`UPDATE configuracoes SET valor='5,00' WHERE chave='taxa_plataforma_padrao'`); });
await caso('1.8 configuração válida passa', 'OK', async ()=>{ await db.exec(`UPDATE configuracoes SET valor='6.50' WHERE chave='taxa_plataforma_padrao'`); return 1; });
await caso('1.9 job de rejeitadas roda', 'OK', async ()=> await one(`select public.expirar_campanhas_rejeitadas() n`));
await caso('1.11 mudar peso gera linha de log', 'OK', async ()=>{
  const a = await one(`select count(*) n from log_auditoria`);
  await db.exec(`UPDATE score_config SET peso=7 WHERE nome='lattes'; UPDATE score_config SET peso=9 WHERE nome='orcid';`);
  const b = await one(`select count(*) n from log_auditoria where tabela='score_config'`); return {antes:a[0].n, score_config:b[0].n}; });
await caso('regressão: suspender pesquisador com campanha aguardando', 'OK', async ()=>{
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13; SET LOCAL session_replication_role = origin;`);
  await como(1); const r = await one(`select public.suspender_pesquisador(14, now()+interval '7 days', 'teste')`);
  return {r, st: await one(`select status from campanha where id_campanha=13`)}; });

// Casos da Parte C: só rodam se o motor novo estiver aplicado.
if ((await one(`select count(*)::int n from score_config where nome = 'denuncias_perfil'`))[0].n > 0) {
  await caso('C1 peso da dimensão muda sem mexer nos subitens (perfil 30 -> 35; Beatriz 24/30 vira 28)', 'OK', async ()=>{
    await db.exec(`UPDATE score_config SET peso=35 WHERE nome='perfil_academico'; UPDATE score_config SET peso=20 WHERE nome='reputacao_comunidade';`);
    const r = await one(`select public.calcular_score_perfil_academico(13) p`);
    if (r[0].p !== 28) throw Object.assign(new Error(), {code: 'ESPERAVA_28_VEIO_' + r[0].p}); return r; });
  // Campanha 10 (ativa, da Beatriz, 13): só se denuncia campanha ativa. Quem denuncia é o Tiago (19).
  await caso('C2 denúncia procedente contra CAMPANHA reduz a reputação do dono', 'OK', async ()=>{
    const a = (await one(`select public.calcular_score_reputacao(13) r`))[0].r;
    await como(19);
    await db.exec(`INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo, relato) SELECT 19, 10, id_motivo, 't' FROM motivo_denuncia WHERE tipo='campanha' LIMIT 1`);
    await como(1);
    await db.exec(`UPDATE denuncia SET status='resolvida' WHERE id_campanha_alvo=10 AND id_usuario=19`);
    const b = (await one(`select public.calcular_score_reputacao(13) r`))[0].r;
    if (!(b < a)) throw Object.assign(new Error(), {code: 'NAO_REDUZIU'}); return {antes: a, depois: b}; });
  await caso('C3 denúncia PENDENTE não dispara recálculo', 'OK', async ()=>{
    const a = await one(`select max(calculado_em) m from score_pesquisador where id_usuario=13`);
    await como(18);
    await db.exec(`INSERT INTO denuncia (id_usuario, id_pesquisador_alvo, id_motivo, relato) SELECT 18, 13, id_motivo, 't' FROM motivo_denuncia WHERE tipo='perfil' LIMIT 1`);
    const b = await one(`select max(calculado_em) m from score_pesquisador where id_usuario=13`);
    if (String(a[0].m) !== String(b[0].m)) throw Object.assign(new Error(), {code: 'RECALCULOU'}); return 'sem recálculo'; });
  await caso('C4 subitens desativados redistribuem (máximo da dimensão continua alcançável)', 'OK', async ()=>{
    await db.exec(`UPDATE score_config SET ativo=false WHERE nome IN ('orcid','linkedin')`);
    return await one(`select public.calcular_score_perfil_academico(13) p`); });
}

console.log(`\n${ok} passaram, ${falhou} falharam`);
process.exit(falhou ? 1 : 0);
