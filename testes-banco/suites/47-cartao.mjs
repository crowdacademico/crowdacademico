// Cartão de crédito: faixa de valor, só flexível, pode ser desligado, tarifa percentual + fixa, e o dinheiro
// só entra em repasse depois que o provedor o libera (criar_repasses_liberados).
import { montarBanco, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const tx = async (fn) => {
  await db.exec('BEGIN');
  try {
    return await fn();
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK');
  }
};
// Flexível no ar cujo dono não tem nenhum cartão ou boleto no seed: cartao_a_liberar() soma todas as campanhas do dono.
const FLEX = await um(`SELECT ca.id_campanha FROM campanha ca WHERE ca.status = 'ativo' AND ca.modelo = 'flexivel'
  AND (ca.data_fim IS NULL OR ca.data_fim > NOW()) AND ca.data_inicio <= NOW()
  AND NOT EXISTS (SELECT 1 FROM contribuicao c JOIN campanha o ON o.id_campanha = c.id_campanha
                  WHERE o.id_usuario = ca.id_usuario AND c.meio_pagamento <> 'pix')
  ORDER BY 1 LIMIT 1`);
const AON = await um("SELECT id_campanha FROM campanha WHERE status = 'ativo' AND modelo = 'all-or-nothing' AND data_fim > NOW() AND data_inicio <= NOW() ORDER BY 1 LIMIT 1");
const DONO = await um(`SELECT id_usuario FROM campanha WHERE id_campanha = ${FLEX}`);
const inserir = (camp, valor, meio, cob) =>
  `INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, id_transacao_api, provedor) VALUES (${camp}, 12, ${valor}, '${meio}', '${cob}', 'fake') RETURNING id_contribuicao`;
console.log('flexível', FLEX, '(dono', DONO + ') | tudo-ou-nada', AON);

caso('cartão abaixo de R$ 20: 90037', await tx(() => db.query(inserir(FLEX, 10, 'cartao_credito', 'c1'))), 'ERRO 90037');
caso('cartão acima de R$ 500: 90038', await tx(() => db.query(inserir(FLEX, 600, 'cartao_credito', 'c1'))), 'ERRO 90038');
caso('cartão em tudo-ou-nada: 90007', await tx(() => db.query(inserir(AON, 100, 'cartao_credito', 'c1'))), 'ERRO 90007');
caso('cartão desligado pelo admin: 91052', await tx(async () => {
  await db.exec("UPDATE configuracoes SET valor = 'false' WHERE chave = 'cartao_habilitado' AND id_usuario IS NULL");
  return db.query(inserir(FLEX, 100, 'cartao_credito', 'c1'));
}), 'ERRO 91052');
caso('tarifa estimada do cartão (R$ 100, 1,99% + 0,49): cobra 102,54', await tx(async () => {
  const id = (await db.query(inserir(FLEX, 100, 'cartao_credito', 'c1'))).rows[0].id_contribuicao;
  return um(`SELECT valor + taxa_pagamento FROM contribuicao WHERE id_contribuicao = ${id}`);
}), '102.54');
caso('ajuste de tarifa do cartão não mexe no parâmetro do Pix', await tx(async () => {
  const id = (await db.query(inserir(FLEX, 100, 'cartao_credito', 'c1'))).rows[0].id_contribuicao;
  await db.query(`SELECT public.ajustar_tarifa_pagamento(${id}, 2.60)`);
  return `${await um(`SELECT taxa_pagamento FROM contribuicao WHERE id_contribuicao = ${id}`)} pix=${await um("SELECT valor FROM configuracoes WHERE chave = 'taxa_pagamento_pix' AND id_usuario IS NULL")}`;
}), '2.60 pix=1.99');

const evento = async (cob, liberado, n) => {
  const ev = await um(`SELECT id_evento FROM public.registrar_evento_pagamento('fake', 'evt_${cob}_${n}', 'cobranca_confirmada', '{}'::jsonb)`);
  return um(`SELECT public.aplicar_evento_pagamento(${ev}, 'fake', '${cob}', 'confirmado', NULL, ${liberado})`);
};

// Campanha ainda no ar: o cartão liberado espera o fim dela, nada de repasse antes do fechamento.
caso('cartão liberado em campanha ainda no ar não gera repasse', await tx(async () => {
  const id = (await db.query(inserir(FLEX, 100, 'cartao_credito', 'c9'))).rows[0].id_contribuicao;
  await evento('c9', true, 9);
  const criados = await um('SELECT public.criar_repasses_liberados()');
  return `${criados} ${await um(`SELECT id_repasse IS NULL FROM contribuicao WHERE id_contribuicao = ${id}`)}`;
}), '0 true');

// Fechamento com Pix + cartão não liberado; depois a liberação cria o repasse do cartão.
const resultado = await tx(async () => {
  await db.exec(replica(`UPDATE contribuicao SET status = 'expirado' WHERE id_campanha = ${FLEX} AND status = 'pendente'`));
  const pix = (await db.query(inserir(FLEX, 100, 'pix', 'p1'))).rows[0].id_contribuicao;
  const cartao = (await db.query(inserir(FLEX, 100, 'cartao_credito', 'c1'))).rows[0].id_contribuicao;
  await evento('p1', true, 1);
  await evento('c1', false, 1);
  await db.exec(replica(`UPDATE campanha SET data_fim = NOW() - INTERVAL '1 minute' WHERE id_campanha = ${FLEX}`));
  await db.query('SELECT public.encerrar_campanhas_vencidas()');
  const noFechamento = await um(`SELECT (SELECT id_repasse IS NOT NULL FROM contribuicao WHERE id_contribuicao = ${pix}) || ',' || (SELECT id_repasse IS NULL FROM contribuicao WHERE id_contribuicao = ${cartao})`);
  await db.query(`SELECT set_config('app.id_usuario_atual', '${DONO}', true)`);
  const aLiberar = await um("SELECT string_agg(valor::text, ',') FROM public.cartao_a_liberar()");
  const antes = await um('SELECT public.criar_repasses_liberados()');
  const aviso = await evento('c1', true, 2);
  const depois = await um('SELECT public.criar_repasses_liberados()');
  const cartaoNoRepasse = await um(`SELECT id_repasse IS NOT NULL AND dinheiro_liberado_em IS NOT NULL FROM contribuicao WHERE id_contribuicao = ${cartao}`);
  const aLiberarDepois = await um('SELECT count(*) FROM public.cartao_a_liberar()');
  return `${noFechamento} | a liberar ${aLiberar} | repasses antes ${antes} | aviso ${aviso} | depois ${depois} | cartão no repasse ${cartaoNoRepasse} | a liberar depois ${aLiberarDepois}`;
});
caso(
  'fechamento: Pix no repasse, cartão fica de fora até liberar; o aviso de liberação cria o repasse do cartão',
  resultado,
  'true,true | a liberar 100.00 | repasses antes 0 | aviso sem_mudanca | depois 1 | cartão no repasse true | a liberar depois 0',
);
console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
