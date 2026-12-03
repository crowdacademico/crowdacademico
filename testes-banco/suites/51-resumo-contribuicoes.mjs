// Resumo de contribuições no Consultar da campanha: quantas pagas (as que entram no arrecadado) e quantas
// no total, só números; lê o dono da campanha ou quem tem contribuicao_visualizar_sensivel; outra pessoa recebe 92038.
import { montarBanco, montarBancoDeProducao, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const CAMP = await um('SELECT id_campanha FROM contribuicao GROUP BY id_campanha ORDER BY count(*) DESC LIMIT 1');
const DONO = await um(`SELECT id_usuario FROM campanha WHERE id_campanha = ${CAMP}`);
const ADMIN = await um("SELECT up.id_usuario FROM usuario_papel up JOIN papel p USING (id_papel) WHERE p.codigo = 'admin' ORDER BY 1 LIMIT 1");
// Rafael (22): conta comum, sem a permissão (a mesma da suíte 27).
const OUTRO = 22;
const real = await um(`SELECT count(*) FILTER (WHERE status IN ('confirmado', 'repassado')) || '/' || count(*) FROM contribuicao WHERE id_campanha = ${CAMP}`);
const soma = async (u) => {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual', '${u}', true)`);
    return await um(`SELECT pagas || '/' || total FROM public.resumo_contribuicoes_campanha(${CAMP})`);
  } finally {
    await db.exec('ROLLBACK');
  }
};
caso('o dono vê o resumo, e ele bate com as contribuições', await soma(DONO), real);
caso('pagas são as que entram no arrecadado (o seed tem pagas e não pagas nessa campanha)', String(real).split('/')[0] !== String(real).split('/')[1], true);
caso('quem tem a permissão (admin) também vê', await soma(ADMIN), real);
// Em desenvolvimento toda conta logada tem a leitura liberada (suíte 17): a recusa vale no banco de produção.
const prod = await montarBancoDeProducao();
caso('outra pessoa, no banco de produção: 92038', await comoUsuario(prod, OUTRO, `SELECT * FROM public.resumo_contribuicoes_campanha(${CAMP})`), 'ERRO 92038');
caso('sem login: 92038', await comoUsuario(db, null, `SELECT * FROM public.resumo_contribuicoes_campanha(${CAMP})`), 'ERRO 92038');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
