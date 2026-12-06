// Gráficos do Dashboard (serie_metricas_dashboard, DOCUMENTACAO_BD.md [03-M-2]): arrecadação, apoios e
// cadastros de p_inicio a p_fim, dia a dia ou mês a mês, com o mesmo tanto de período anterior, todo dia presente mesmo
// zerado; só apoio pago entra; datas trocadas são desinvertidas; teto de 2 anos (dia) e 10 anos (mês); sem
// relatorio_visualizar, 92011.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const ADMIN = 1;
// "hoje" no fuso da função (Brasília), como o React manda.
const HOJE = "((now() AT TIME ZONE 'America/Sao_Paulo')::date)";
const serie = (inicio, fim, mensal) => `SELECT * FROM public.serie_metricas_dashboard(${inicio}, ${fim}, ${mensal})`;
const TRINTA = serie(`${HOJE} - 29`, HOJE, false);

// Roda como o Nest (app_nestjs) com a sessão de `usuario`; preparo roda antes, como dono.
async function como(usuario, sql, preparo = '') {
  await db.exec('BEGIN');
  try {
    if (preparo) await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${usuario}',true)`);
    return (await db.query(sql)).rows;
  } catch (e) {
    return 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}
const qtd = (linhas) => (Array.isArray(linhas) ? linhas.length : linhas);
const anteriores = (linhas) => (Array.isArray(linhas) ? linhas.filter((d) => d.periodo_anterior).length : linhas);
const isoDe = (valor) => {
  const d = new Date(valor);
  return d.toISOString().slice(0, 10); // o DATE chega como meia-noite UTC
};

const dias = await como(ADMIN, TRINTA);
caso('30 dias: 60 linhas (30 atuais + 30 anteriores)', qtd(dias), 60);
caso('30 dias: 30 marcadas como período anterior', anteriores(dias), 30);

const sete = await como(ADMIN, serie(`${HOJE} - 6`, HOJE, false));
caso('7 dias escolhidos: 14 linhas (7 + 7 anteriores)', qtd(sete), 14);

const intervalo = await como(ADMIN, serie("'2026-03-10'", "'2026-03-19'", false));
caso('de 10/03 a 19/03: começa em 28/02 (10 dias antes) e termina em 19/03', Array.isArray(intervalo)
  ? `${isoDe(intervalo[0].periodo_inicio)} a ${isoDe(intervalo.at(-1).periodo_inicio)}` : intervalo, '2026-02-28 a 2026-03-19');

const trocadas = await como(ADMIN, serie("'2026-03-19'", "'2026-03-10'", false));
caso('datas trocadas dão o mesmo resultado', qtd(trocadas), qtd(intervalo));

const meses = await como(ADMIN, serie(`(date_trunc('month', ${HOJE}) - interval '11 months')::date`, HOJE, true));
caso('12 meses: 24 linhas', qtd(meses), 24);
caso('12 meses: todo início é dia 1', Array.isArray(meses) ? meses.every((m) => new Date(m.periodo_inicio).getUTCDate() === 1) : meses, true);

const longo = await como(ADMIN, serie("'2010-01-01'", "'2026-01-01'", false));
caso('dia a dia: teto de 2 anos (731 dias + 731 anteriores)', qtd(longo), 1462);

// Um apoio pago hoje entra; um pendente não.
const hoje = (linhas) => (Array.isArray(linhas) ? linhas.at(-1) : null);
const comPago = await como(ADMIN, TRINTA,
  `INSERT INTO contribuicao (id_campanha, valor, meio_pagamento, status) SELECT id_campanha, 123.45, 'pix', 'confirmado' FROM campanha WHERE status = 'ativo' LIMIT 1;`);
const semPago = await como(ADMIN, TRINTA);
caso('apoio pago hoje soma no dia de hoje', hoje(comPago) && hoje(semPago)
  ? Number(hoje(comPago).valor_arrecadado) - Number(hoje(semPago).valor_arrecadado) : 'sem linha', 123.45);
const comPendente = await como(ADMIN, TRINTA,
  `INSERT INTO contribuicao (id_campanha, valor, meio_pagamento, status) SELECT id_campanha, 50, 'pix', 'pendente' FROM campanha WHERE status = 'ativo' LIMIT 1;`);
caso('apoio pendente não entra', hoje(comPendente) && hoje(semPago)
  ? Number(hoje(comPendente).valor_arrecadado) - Number(hoje(semPago).valor_arrecadado) : 'sem linha', 0);

// Quem não tem relatorio_visualizar: o primeiro usuário sem a permissão.
const semPermissao = Object.values((await db.query(`SELECT u.id_usuario FROM usuario u
  WHERE NOT EXISTS (SELECT 1 FROM usuario_papel up JOIN papel_permissao pp ON pp.id_papel = up.id_papel
    JOIN permissao p ON p.id_permissao = pp.id_permissao WHERE up.id_usuario = u.id_usuario AND p.nome = 'relatorio_visualizar')
  ORDER BY u.id_usuario LIMIT 1`)).rows[0] ?? {})[0];
caso('sem relatorio_visualizar: recusado (92011)', await como(semPermissao, TRINTA), 'ERRO 92011');

const priv = (await db.query(`SELECT
  has_function_privilege('app_nestjs', 'public.serie_metricas_dashboard(date,date,boolean)', 'EXECUTE') AS nest,
  has_function_privilege('public', 'public.serie_metricas_dashboard(date,date,boolean)', 'EXECUTE') AS publico,
  to_regprocedure('public.serie_metricas_dashboard(boolean)') IS NULL AS sem_antiga`)).rows[0];
caso('o app_nestjs pode chamar; o PUBLIC não', priv.nest && !priv.publico, true);
caso('a versão antiga, de um parâmetro só, não existe', priv.sem_antiga, true);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
