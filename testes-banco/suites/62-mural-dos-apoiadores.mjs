// Mural dos apoiadores (RF-103 a RF-105): a recompensa da campanha, uma só, com o valor mínimo. Entra quem
// SOMA o mínimo nas contribuições que contam (mural_apoiadores, 05); a desistência tira, a devolução porque a campanha
// não deu certo não tira; o anônimo entra sem nome; com alguém no mural, a recompensa trava (91067).
// Substitui as suítes 62 (link obrigatório), 63 (recompensa automática) e 64 (liberada e ganhadores).
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

// Campanha 3 (no ar) tem mural a partir de R$ 20 no seed; a 4 não tem mural.
const CAMPANHA = 3;
const SEM_MURAL = 4;
const pessoa = (await db.query(`SELECT u.id_usuario, u.nome FROM usuario u
  WHERE NOT u.deletado AND NOT EXISTS (SELECT 1 FROM contribuicao c WHERE c.id_campanha = ${CAMPANHA} AND c.id_usuario = u.id_usuario)
  ORDER BY u.id_usuario LIMIT 1`)).rows[0];

// Roda o preparo e a pergunta numa transação desfeita no fim.
async function dentro(preparo, pergunta) {
  await db.exec('BEGIN');
  try {
    if (preparo) await db.exec(preparo);
    const r = await db.query(pergunta);
    return r.rows[0]?.r ?? null;
  } catch (e) {
    return 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}
const contribuicao = (valor, { status = 'confirmado', anonima = false, desistida = false } = {}) =>
  `INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, anonima, provedor)
     VALUES (${CAMPANHA}, ${pessoa.id_usuario}, ${valor}, 'pix', ${anonima}, 'fake');
   UPDATE contribuicao SET status = 'confirmado' WHERE id_contribuicao = currval('contribuicao_id_contribuicao_seq');
   ${status !== 'confirmado' ? `UPDATE contribuicao SET status = '${status}' WHERE id_contribuicao = currval('contribuicao_id_contribuicao_seq');` : ''}
   ${desistida ? `UPDATE contribuicao SET desistida_em = NOW() WHERE id_contribuicao = currval('contribuicao_id_contribuicao_seq');` : ''}`;
const naMural = `SELECT (count(*) FILTER (WHERE nome = '${pessoa.nome.replace(/'/g, "''")}'))::int AS r FROM public.mural_apoiadores(${CAMPANHA})`;
const anonimosNoMural = `SELECT (count(*) FILTER (WHERE nome IS NULL))::int AS r FROM public.mural_apoiadores(${CAMPANHA})`;
const anonimosAntes = await dentro(null, anonimosNoMural);

caso('R$ 10: abaixo do mínimo, fora do mural', await dentro(contribuicao(10), naMural), 0);
caso('R$ 10 + R$ 10: a soma alcança o mínimo', await dentro(contribuicao(10) + contribuicao(10), naMural), 1);
caso('duas contribuições: aparece uma vez só', await dentro(contribuicao(30) + contribuicao(30), naMural), 1);
caso('pendente não conta', await dentro(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, provedor)
  VALUES (${CAMPANHA}, ${pessoa.id_usuario}, 100, 'pix', 'fake');`, naMural), 0);
caso('anônimo entra sem nome', await dentro(contribuicao(50, { anonima: true }), anonimosNoMural), anonimosAntes + 1);
caso('anônimo: o nome não aparece', await dentro(contribuicao(50, { anonima: true }), naMural), 0);
caso('desistência abaixo do mínimo: sai do mural',
  await dentro(contribuicao(10) + contribuicao(10, { status: 'a_devolver', desistida: true }), naMural), 0);
caso('devolução porque a campanha não deu certo: continua no mural',
  await dentro(contribuicao(50, { status: 'a_devolver' }), naMural), 1);
caso('estorno pelo provedor (reembolsado): sai do mural',
  await dentro(contribuicao(50, { status: 'reembolsado' }), naMural), 0);
caso('contribuicao_no_mural acompanha a soma',
  await dentro(contribuicao(10) + contribuicao(10), `SELECT public.contribuicao_no_mural(currval('contribuicao_id_contribuicao_seq')::int) AS r`), true);

const recompensa = `(SELECT id_recompensa FROM recompensa WHERE id_campanha = ${CAMPANHA})`;
caso('trava: com gente no mural, o valor mínimo não muda',
  await dentro(contribuicao(50), `UPDATE recompensa SET valor_minimo = 999 WHERE id_recompensa = ${recompensa} RETURNING 1 AS r`), 'ERRO 91067');
caso('trava: com gente no mural, não desativa',
  await dentro(contribuicao(50), `UPDATE recompensa SET ativo = FALSE WHERE id_recompensa = ${recompensa} RETURNING 1 AS r`), 'ERRO 91067');
caso('trava: com gente no mural, não exclui',
  await dentro(contribuicao(50), `DELETE FROM recompensa WHERE id_recompensa = ${recompensa} RETURNING 1 AS r`), 'ERRO 91067');
caso('a mensagem de agradecimento continua editável',
  await dentro(contribuicao(50), `UPDATE recompensa SET descricao = 'Obrigado!' WHERE id_recompensa = ${recompensa} RETURNING 1 AS r`), 1);

caso('campanha sem recompensa: mural vazio',
  await dentro(null, `SELECT count(*)::int AS r FROM public.mural_apoiadores(${SEM_MURAL})`), 0);
caso('sem mural, ninguém está no mural',
  await dentro(null, `SELECT count(*)::int AS r FROM contribuicao c WHERE c.id_campanha = ${SEM_MURAL} AND public.contribuicao_no_mural(c.id_contribuicao)`), 0);
caso('uma recompensa por campanha',
  await dentro(`INSERT INTO recompensa (id_campanha, valor_minimo) VALUES (${SEM_MURAL}, 10);`,
    `INSERT INTO recompensa (id_campanha, valor_minimo) VALUES (${SEM_MURAL}, 20) RETURNING 1 AS r`), 'ERRO 23505');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
