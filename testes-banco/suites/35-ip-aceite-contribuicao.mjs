// IP do aceite na contribuição: o Termo v5 diz que o IP é registrado e guardado por 5 anos;
// limpar_ip_aceite_contribuicao() apaga o IP mais velho que configuracoes.ip_aceite_contribuicao_retencao_dias.
import { montarBanco, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];

// Termo
caso('o Termo da conta vigente é a v2', await um("select versao from termos_de_uso where tipo = 'cadastro' and ativo"), 'v2-2026-10-03');
caso('a v2 diz que o IP é registrado, inclusive na anônima', await um("select conteudo like '%endereço IP de onde a contribuição foi feita (inclusive na contribuição anônima)%' from termos_de_uso where tipo = 'cadastro' and versao = 'v2-2026-10-03'"), true);
caso('a v2 diz o prazo de 5 anos', await um("select conteudo like '%guardado por 5 (cinco) anos%' from termos_de_uso where tipo = 'cadastro' and versao = 'v2-2026-10-03'"), true);
caso('a v1 continua no histórico, desativada', await um("select ativo from termos_de_uso where tipo = 'cadastro' and versao = 'v1-2026-01-01'"), false);
caso('as contas do seed já aceitaram a v2 (nenhuma data no futuro)', await um("select count(*)::int from usuario_termo ut join termos_de_uso t using(id_termo) where t.tipo = 'cadastro' and t.versao = 'v2-2026-10-03' and ut.aceito_em <= now()"), await um('select count(*)::int - 1 from usuario'));

// Parâmetro
caso('parâmetro de retenção: 1825 dias (5 anos)', await um("select valor from configuracoes where chave = 'ip_aceite_contribuicao_retencao_dias'"), '1825');

// Limpeza
const preparo = `
  INSERT INTO aceite_termo_contribuicao (id_contribuicao, id_termo, aceito_em, ip_aceite)
  SELECT c.id_contribuicao, (SELECT id_termo FROM termos_de_uso WHERE tipo = 'cadastro' AND versao = 'v2-2026-10-03'), NOW() - INTERVAL '6 years', '10.0.0.1'
  FROM contribuicao c WHERE NOT EXISTS (SELECT 1 FROM aceite_termo_contribuicao a WHERE a.id_contribuicao = c.id_contribuicao) LIMIT 1;
  UPDATE aceite_termo_contribuicao SET aceito_em = NOW() - INTERVAL '6 years', ip_aceite = '10.0.0.2'
  WHERE id_aceite_contrib = (SELECT min(id_aceite_contrib) FROM aceite_termo_contribuicao);`;
{
  await db.exec('BEGIN');
  await db.exec(preparo);
  const velhosAntes = await um("select count(*)::int from aceite_termo_contribuicao where ip_aceite is not null and aceito_em < now() - interval '1825 days'");
  const recentes = await um("select count(*)::int from aceite_termo_contribuicao where ip_aceite is not null and aceito_em >= now() - interval '1825 days'");
  await db.exec('SET LOCAL ROLE app_nestjs');
  const n = await um('select public.limpar_ip_aceite_contribuicao()');
  await db.exec('RESET ROLE');
  const velhosComIp = await um("select count(*)::int from aceite_termo_contribuicao where ip_aceite is not null and aceito_em < now() - interval '1825 days'");
  const recentesDepois = await um("select count(*)::int from aceite_termo_contribuicao where ip_aceite is not null and aceito_em >= now() - interval '1825 days'");
  const aceitesInteiros = await um('select count(*)::int from aceite_termo_contribuicao where id_termo is null');
  await db.exec('ROLLBACK');
  caso('limpeza: apaga o IP dos aceites de mais de 5 anos', `apagados=${n} de ${velhosAntes} velhos_com_ip=${velhosComIp}`, `apagados=${velhosAntes} de ${velhosAntes} velhos_com_ip=0`);
  caso('limpeza: os aceites recentes guardam o IP', recentesDepois, recentes);
  caso('limpeza: só o IP sai, o aceite continua inteiro', aceitesInteiros, 0);
}
{
  await db.exec('BEGIN');
  await db.exec(preparo + "UPDATE configuracoes SET valor = '0' WHERE chave = 'ip_aceite_contribuicao_retencao_dias';");
  await db.exec('SET LOCAL ROLE app_nestjs');
  const n = await um('select public.limpar_ip_aceite_contribuicao()');
  await db.exec('ROLLBACK');
  caso('retenção 0 = guardar para sempre', n, 0);
}
caso('app_nestjs não altera o aceite direto (só pela função)', await comoUsuario(db, 1, "UPDATE aceite_termo_contribuicao SET ip_aceite = NULL"), 'ERRO 42501');

// O que o Nest faz no POST /contribuicao: grava a contribuição e, em seguida, o aceite da versão vigente
// do Termo da conta com o IP. Logado e sem conta (sessão pelo token), sob a regra de acesso do app_nestjs.
const aceiteComo = async (u, token) => {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    if (u !== null) await db.query(`select set_config('app.id_usuario_atual', '${u}', true)`);
    await db.query(`select set_config('app.token_sessao_atual', '${token}', true)`);
    const camp = (await db.query("SELECT id_campanha FROM campanha WHERE status = 'ativo' AND data_inicio <= NOW() AND (data_fim IS NULL OR data_fim > NOW()) ORDER BY 1 LIMIT 1")).rows[0].id_campanha;
    const id = (await db.query(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, anonima, token_sessao, provedor)
      VALUES (${camp}, ${u ?? 'NULL'}, 50, 'pix', ${u === null}, '${token}', 'fake') RETURNING id_contribuicao`)).rows[0].id_contribuicao;
    await db.query(`INSERT INTO aceite_termo_contribuicao (id_contribuicao, id_termo, ip_aceite)
      SELECT $1, id_termo, $2 FROM termos_de_uso WHERE tipo = 'cadastro' AND ativo LIMIT 1`, [id, '203.0.113.7']);
    return (await db.query(`SELECT t.versao || ' ' || a.ip_aceite AS r FROM aceite_termo_contribuicao a JOIN termos_de_uso t USING (id_termo) WHERE a.id_contribuicao = ${id}`)).rows[0]?.r;
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK');
  }
};
caso('contribuição logada grava o aceite da versão vigente com o IP', await aceiteComo(12, '11111111-1111-1111-1111-111111111111'), 'v2-2026-10-03 203.0.113.7');
caso('contribuição sem conta também grava (sessão pelo token)', await aceiteComo(null, '22222222-2222-2222-2222-222222222222'), 'v2-2026-10-03 203.0.113.7');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
