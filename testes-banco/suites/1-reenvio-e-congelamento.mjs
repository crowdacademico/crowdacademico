import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P = (process.env.PASTA_SQL || RAIZ_SQL) + '/';
const db = new PGlite({ extensions: EXTENSOES });
const arquivos = ['01_extensoes_enums_tabelas.sql', '02_indices.sql', '03_funcoes_seguranca.sql', '04_rls_policies.sql', '05_regras_negocio.sql', '06_grants.sql', '07_seed_dados.sql', '08_trigger_signup_usuario.sql'];
for (const f of arquivos) await db.exec(fs.readFileSync(P + f, 'utf8'));
const extra = process.argv[2];
if (extra) { const t = fs.readFileSync(extra, 'utf8'); await db.exec(t); await db.exec(t); console.log('aplicado 2x', extra); }

const como = (id) => db.query(`select set_config('app.id_usuario_atual','${id}',true)`);
const um = async (s) => (await db.query(s)).rows;
let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN');
  let r;
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v); }
  catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 150));
}
const replica = (sql) => db.exec(`SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`);
// No seed, a dona (14) tem 2 campanhas ativas e bateria no limite de simultâneas (91018) ao reenviar;
// o preparo encerra as outras dela, dentro da transação do caso (desfeita no fim).
const completaRascunho = () => replica(`UPDATE campanha SET status='encerrado', encerrado_em=now() WHERE id_usuario=14 AND id_campanha<>13 AND status IN ('ativo','aguardando_aprovacao');
  UPDATE campanha SET data_inicio=now()+interval '2 days', data_fim=now()+interval '32 days' WHERE id_campanha=13;
  INSERT INTO orcamento_campanha (id_campanha,categoria,valor) VALUES (13,'Material',15000);
  INSERT INTO marco_cronograma (id_campanha,titulo,data_prevista) VALUES (13,'M1',now()+interval '5 days'),(13,'M2',now()+interval '10 days'),(13,'M3',now()+interval '20 days')`);
// deixa a campanha 13 (o rascunho do seed) rejeitada, com N rejeições, a última há `dias` dias
const rejeitadaRascunho = (n, dias) => replica(`DELETE FROM historico_rejeicao WHERE id_campanha=13; UPDATE campanha SET status='rejeitado' WHERE id_campanha=13;
  INSERT INTO historico_rejeicao (id_campanha,id_usuario_dono,titulo_campanha,id_admin,justificativa,rejeitado_em)
  SELECT 13,14,'t',1,'j', now() - (interval '1 day' * ${dias}) - (interval '1 hour' * g) FROM generate_series(0, ${n - 1}) g`);

const temSituacao = (await um(`select count(*)::int n from pg_proc where proname='fn_campanha_situacao_reenvio'`))[0].n > 0;
console.log('função nova presente:', temSituacao);

// ---- números do ciclo de reenvio (max=3): restantes = max(0, 3-(n-1)), somente leitura = n>3
for (const [n, restantes, ro] of [[1, 3, false], [2, 2, false], [3, 1, false], [4, 0, true], [5, 0, true]]) {
  await caso(`esgotados com ${n} rejeição(ões): somente leitura = ${ro}`, 'OK', async () => {
    await rejeitadaRascunho(n, 1);
    const r = (await um(`select public.fn_campanha_reenvios_esgotados(13) e`))[0].e;
    if (r !== ro) throw Object.assign(new Error(), { code: 'ESGOTADOS_' + r });
    if (temSituacao) {
      const s = (await um(`select * from public.fn_campanha_situacao_reenvio(13)`))[0];
      if (s.rejeicoes !== n || s.reenvios_restantes !== restantes || s.somente_leitura !== ro || !s.prazo_reenvio_ate) throw Object.assign(new Error(), { code: 'SITUACAO_' + JSON.stringify(s) });
    }
    return { n, ro };
  });
}
if (temSituacao) {
  await caso('situação: campanha sem histórico = 0 rejeições, prazo nulo', 'OK', async () => {
    await replica(`DELETE FROM historico_rejeicao WHERE id_campanha=13`);
    const s = (await um(`select * from public.fn_campanha_situacao_reenvio(13)`))[0];
    if (s.rejeicoes !== 0 || s.reenvios_restantes !== 3 || s.somente_leitura !== false || s.prazo_reenvio_ate !== null) throw Object.assign(new Error(), { code: 'VAZIO_' + JSON.stringify(s) });
    return s;
  });
  await caso('situação: prazo = última rejeição + 30 dias', 'OK', async () => {
    await rejeitadaRascunho(1, 10);
    const s = (await um(`select prazo_reenvio_ate <= now() + interval '20 days 1 minute' and prazo_reenvio_ate >= now() + interval '19 days 23 hours' ok from public.fn_campanha_situacao_reenvio(13)`))[0];
    if (!s.ok) throw Object.assign(new Error(), { code: 'PRAZO_ERRADO' });
    return s;
  });
}

// ---- transição de reenvio (dono, sessão 14)
await caso('dono reenvia rejeitada dentro do prazo (29 dias)', 'OK', async () => {
  await completaRascunho(); await rejeitadaRascunho(1, 29); await como(14);
  await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
  return (await um(`select status from campanha where id_campanha=13`))[0];
});
await caso('dono reenvia com prazo vencido (31 dias): 91026', 'ERRO 91026', async () => {
  await completaRascunho(); await rejeitadaRascunho(1, 31); await como(14);
  await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
});
await caso('dono reenvia com reenvios esgotados (4 rejeições): 91025', 'ERRO 91025', async () => {
  await completaRascunho(); await rejeitadaRascunho(4, 1); await como(14);
  await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
});
await caso('admin reenvia rejeitada de outro (Campo de Testes)', 'OK', async () => {
  await completaRascunho(); await rejeitadaRascunho(1, 1); await como(1);
  await db.exec(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
});

await caso('admin reenvia rejeitada de outro com reenvios esgotados: 91025', 'ERRO 91025', async () => {
  await completaRascunho(); await rejeitadaRascunho(4, 1); await como(1);
  await db.exec("UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13");
});
await caso('admin reenvia rejeitada de outro na ultima chance (3 rejeicoes)', 'OK', async () => {
  await completaRascunho(); await rejeitadaRascunho(3, 1); await como(1);
  await db.exec("UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13");
});

// ---- expiração
await caso('expirar: rejeitada há 31 dias é apagada, com histórico preservado', 'OK', async () => {
  await replica(`DELETE FROM denuncia WHERE id_campanha_alvo=13; DELETE FROM solicitacao_encerramento WHERE id_campanha=13`);
  await rejeitadaRascunho(1, 31);
  const n = (await um(`select public.expirar_campanhas_rejeitadas() n`))[0].n;
  const existe = (await um(`select count(*)::int c from campanha where id_campanha=13`))[0].c;
  const hist = (await um(`select count(*)::int c from historico_rejeicao where id_campanha=13`))[0].c;
  if (existe !== 0 || hist !== 1) throw Object.assign(new Error(), { code: `EXPIRAR_${existe}_${hist}` });
  return { n };
});
await caso('expirar: rejeitada há 29 dias é mantida', 'OK', async () => {
  await rejeitadaRascunho(1, 29);
  await um(`select public.expirar_campanhas_rejeitadas()`);
  const existe = (await um(`select count(*)::int c from campanha where id_campanha=13`))[0].c;
  if (existe !== 1) throw Object.assign(new Error(), { code: 'APAGOU_CEDO' });
});
await caso('expirar: rejeitada com contribuição não derruba o job', 'OK', async () => {
  await rejeitadaRascunho(1, 31);
  await replica(`INSERT INTO contribuicao (id_campanha,id_usuario,valor,meio_pagamento,status) VALUES (13,23,50,'pix','confirmado')`);
  await um(`select public.expirar_campanhas_rejeitadas()`);
});

// ---- congelamento por status (pós-aprovação): as 5 do conjunto bloqueiam, rascunho e aguardando não
for (const st of ['ativo', 'sucesso', 'nao_atingido', 'encerrado', 'encerrado_moderacao']) {
  await caso(`congelamento: alterar título com status ${st} é barrado`, 'ERRO 91', async () => {
    await replica(`UPDATE campanha SET status='${st}', aprovado_em=now() - interval '10 days', data_inicio=now() - interval '5 days', data_fim=now() + interval '20 days' WHERE id_campanha=13`);
    await como(1);
    await db.exec(`UPDATE campanha SET titulo='outro título' WHERE id_campanha=13`);
  });
}
await caso('congelamento: título de rascunho continua editável', 'OK', async () => { await como(1); await db.exec(`UPDATE campanha SET titulo='novo' WHERE id_campanha=13`); });
await caso('congelamento: orçamento de campanha ativa não aceita item novo', 'ERRO 91', async () => {
  await replica(`UPDATE campanha SET status='ativo', aprovado_em=now() - interval '10 days', data_inicio=now() - interval '5 days', data_fim=now() + interval '20 days' WHERE id_campanha=13`);
  await como(1);
  await db.exec(`INSERT INTO orcamento_campanha (id_campanha,categoria,valor) VALUES (13,'Extra',10)`);
});
await caso('congelamento: marco de campanha ativa não aceita item novo', 'ERRO 91', async () => {
  await replica(`UPDATE campanha SET status='ativo', aprovado_em=now() - interval '10 days', data_inicio=now() - interval '5 days', data_fim=now() + interval '20 days' WHERE id_campanha=13`);
  await como(1);
  await db.exec(`INSERT INTO marco_cronograma (id_campanha,titulo,data_prevista) VALUES (13,'Extra',now() + interval '9 days')`);
});
// Aguardando aprovação, nem o conteúdo nem orçamento e cronograma mudam (91063).
await caso('aguardando aprovação: título não muda (91063)', 'ERRO 91063', async () => {
  await replica(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
  await como(1);
  await db.exec(`UPDATE campanha SET titulo='outro título' WHERE id_campanha=13`);
});
await caso('aguardando aprovação: orçamento não aceita item novo (91063)', 'ERRO 91063', async () => {
  await replica(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
  await como(1);
  await db.exec(`INSERT INTO orcamento_campanha (id_campanha,categoria,valor) VALUES (13,'Extra',10)`);
});
await caso('aguardando aprovação: marco não aceita item novo (91063)', 'ERRO 91063', async () => {
  await replica(`UPDATE campanha SET status='aguardando_aprovacao' WHERE id_campanha=13`);
  await como(1);
  await db.exec(`INSERT INTO marco_cronograma (id_campanha,titulo,data_prevista) VALUES (13,'Extra',now() + interval '9 days')`);
});
await caso('orçamento de rascunho continua editável', 'OK', async () => { await como(1); await db.exec(`INSERT INTO orcamento_campanha (id_campanha,categoria,valor) VALUES (13,'Extra',10)`); });

// ---- encerrado_em carimbado ao entrar em estado terminal
await caso('encerrado_em: job encerra vencida e carimba', 'OK', async () => {
  await replica(`UPDATE campanha SET data_inicio=now()-interval '30 days', data_fim=now()-interval '1 day' WHERE id_campanha=10`);
  await um(`select public.encerrar_campanhas_vencidas()`);
  const r = (await um(`select status, encerrado_em is not null e from campanha where id_campanha=10`))[0];
  if (!r.e) throw Object.assign(new Error(), { code: 'SEM_ENCERRADO_EM' });
  return r;
});
await caso('encerrado_em: moderação (ativo -> encerrado_moderacao) carimba', 'OK', async () => {
  await como(1);
  await db.exec(`UPDATE campanha SET status='encerrado_moderacao' WHERE id_campanha=10`);
  const r = (await um(`select encerrado_em is not null e from campanha where id_campanha=10`))[0];
  if (!r.e) throw Object.assign(new Error(), { code: 'SEM_ENCERRADO_EM' });
});
console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
