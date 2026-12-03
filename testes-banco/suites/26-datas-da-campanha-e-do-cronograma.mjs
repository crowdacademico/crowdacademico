// Regras do banco ligadas às heurísticas de Nielsen.
// Datas da campanha: a tela manda o começo do dia de início (00:00) e o fim do dia de fim (23:59:59) no fuso de quem
// usa; a duração conta dias de calendário e o marco pode cair no próprio dia de início.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const PESQUISADOR = 13;

// Roda `sql` como postgres (as triggers valem igual) dentro de BEGIN ... ROLLBACK.
async function tentar(sql) {
  await db.exec('BEGIN');
  let r = 'OK';
  try {
    await db.exec(sql);
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

const campanha = (inicio, fim) => `INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira, status, data_inicio, data_fim)
  SELECT ${PESQUISADOR}, (SELECT min(id_area_conhecimento) FROM area_conhecimento WHERE id_pai IS NOT NULL), 'Teste datas', 1000,
    'rascunho', '${inicio}'::timestamptz, '${fim}'::timestamptz`;

// 1. Duração em dias de calendário (prazo padrão do seed: 15 a 60 dias)
caso('60 dias de calendário, fim às 23:59:59', await tentar(campanha('2026-12-01 00:00:00-03', '2027-01-30 23:59:59-03')), 'OK');
caso('61 dias de calendário', await tentar(campanha('2026-12-01 00:00:00-03', '2027-01-31 23:59:59-03')), 'ERRO 90012');
caso('15 dias de calendário, fim às 23:59:59', await tentar(campanha('2026-12-01 00:00:00-03', '2026-12-16 23:59:59-03')), 'OK');
caso('14 dias de calendário', await tentar(campanha('2026-12-01 00:00:00-03', '2026-12-15 23:59:59-03')), 'ERRO 90012');

// 2. Marco do cronograma no próprio dia de início (a tela manda 00:00 do dia, o mesmo instante do início)
const marco = (data) => `${campanha('2026-12-01 00:00:00-03', '2027-01-15 23:59:59-03')};
  INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista)
  SELECT id_campanha, 'Marco', '${data}'::timestamptz FROM campanha WHERE titulo = 'Teste datas'`;
caso('marco no dia de início', await tentar(marco('2026-12-01 00:00:00-03')), 'OK');
caso('marco no dia anterior ao início', await tentar(marco('2026-11-30 00:00:00-03')), 'ERRO 90008');

// 3. Contagem de aceites por versão do Termo (RF-091): a conta comum (sem permissão de ver aceite de contribuição)
//    enxerga o mesmo número que o banco tem, porque a função não passa pela RLS e só devolve o número.
const lista = (linhas) => linhas.map((l) => `${l.id_termo}:${l.n}`).join(',');
const reais = lista((await db.query(`SELECT t.id_termo,
    ((SELECT count(*) FROM usuario_termo u WHERE u.id_termo = t.id_termo)
     + (SELECT count(*) FROM aceite_termo_contribuicao a WHERE a.id_termo = t.id_termo))::int AS n
  FROM termos_de_uso t ORDER BY 1`)).rows);
await db.exec('BEGIN');
await db.exec('SET LOCAL ROLE app_nestjs');
await db.query("select set_config('app.id_usuario_atual','23',true)");
const vistos = lista((await db.query('SELECT id_termo, public.contar_aceites_termo(id_termo) AS n FROM termos_de_uso ORDER BY 1')).rows);
await db.exec('ROLLBACK');
caso('contagem de aceites igual para conta sem permissão especial', vistos, reais);
caso(
  'o seed tem aceite de contribuição (o caso que a RLS esconderia)',
  String((await db.query('SELECT count(*)::int n FROM aceite_termo_contribuicao')).rows[0].n > 0),
  'true',
);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
