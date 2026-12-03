// Eventos de Pagamento: listar_revisoes_pagamento traz TODOS os avisos do provedor, do mais novo para o
// mais antigo, cada um numa situação (processado, tentar de novo, em revisão manual, revisão resolvida), com o sentido do
// dinheiro em todo aviso que o moveu. Exige evento_pagamento_visualizar (92037); filtro desconhecido, 90035. Contestação
// de cartão vai para revisão manual e o repasse só sai depois da carência (repasse_carencia_dias).
import { montarBanco, montarBancoDeProducao, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const comoAdmin = async (sql) => {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query("select set_config('app.id_usuario_atual', '1', true)");
    return (await db.query(sql)).rows;
  } finally {
    await db.exec('ROLLBACK');
  }
};
const um = async (sql) => Object.values((await comoAdmin(sql))[0] ?? {})[0];

caso('traz todos os avisos da caixa de entrada', await um('SELECT count(*) FROM public.listar_revisoes_pagamento()'),
  (await db.query('SELECT count(*)::int n FROM evento_pagamento')).rows[0].n);
caso('as quatro situações aparecem no seed',
  await um("SELECT string_agg(DISTINCT situacao, ',' ORDER BY situacao) FROM public.listar_revisoes_pagamento()"),
  'em_revisao_manual,processado,revisao_resolvida,vale_tentar_de_novo');
caso('do mais novo para o mais antigo', await um(`SELECT bool_and(recebido_em >= proximo) FROM (
  SELECT recebido_em, lead(recebido_em) OVER () AS proximo FROM public.listar_revisoes_pagamento()) t WHERE proximo IS NOT NULL`), true);
caso('o limite corta o histórico mais velho, não o aviso de agora',
  await um('SELECT max(recebido_em) = (SELECT max(recebido_em) FROM evento_pagamento) FROM public.listar_revisoes_pagamento(NULL, 3)'), true);
caso('filtrar por situação traz só ela',
  await um("SELECT bool_and(situacao = 'processado') FROM public.listar_revisoes_pagamento('processado')"), true);
caso('situação desconhecida: 90035', await comoUsuario(db, 1, "SELECT * FROM public.listar_revisoes_pagamento('qualquer')"), 'ERRO 90035');
caso('pagamento processado é entrada',
  await um("SELECT string_agg(DISTINCT sentido, ',') FROM public.listar_revisoes_pagamento('processado') WHERE tipo_evento = 'PAYMENT_CONFIRMED'"), 'entrada');
caso('repasse concluído é saída, ligado ao repasse',
  await um("SELECT bool_and(sentido = 'saida' AND id_repasse IS NOT NULL) FROM public.listar_revisoes_pagamento('processado') WHERE tipo_evento = 'TRANSFER_DONE'"), true);
caso('estorno aplicado é saída',
  await um("SELECT count(*) FROM public.listar_revisoes_pagamento('processado') WHERE tipo_evento = 'PAYMENT_REFUNDED' AND sentido = 'saida'"), 1);
caso('vencimento e falha de transferência não movem dinheiro',
  await um("SELECT count(*) FROM public.listar_revisoes_pagamento() WHERE tipo_evento IN ('PAYMENT_OVERDUE', 'TRANSFER_FAILED') AND sentido IS NOT NULL"), 0);
// Contestação de cartão (chargeback): revisão manual ligada à contribuição, sem mudar o status dela.
const contestar = (cobranca) => `SELECT public.registrar_contestacao_pagamento(
  (SELECT id_evento FROM public.registrar_evento_pagamento('seed', 'evt_cb_' || '${cobranca}', 'PAYMENT_CHARGEBACK_REQUESTED', '{}'::jsonb)),
  'seed', '${cobranca}', 'Contestação de cartão aberta.') AS r`;
{
  await db.exec('BEGIN');
  const r = (await db.query(contestar('pay_seed_020'))).rows[0].r;
  const contribuicao = (await db.query('SELECT status FROM contribuicao WHERE id_contribuicao = 20')).rows[0].status;
  await db.query("select set_config('app.id_usuario_atual', '1', true)");
  const linha = (await db.query("SELECT situacao, id_contribuicao, sentido FROM public.listar_revisoes_pagamento() WHERE tipo_evento = 'PAYMENT_CHARGEBACK_REQUESTED'")).rows[0];
  await db.exec('ROLLBACK');
  caso('contestação de cartão vai para revisão manual sem mudar a contribuição', `${r} ${contribuicao}`, 'revisao_manual confirmado');
  caso('a contestação aparece ligada à contribuição, como saída', `${linha.situacao} ${linha.id_contribuicao} ${linha.sentido}`, 'em_revisao_manual 20 saida');
}
{
  await db.exec('BEGIN');
  const r = (await db.query(contestar('pay_seed_desconhecida'))).rows[0].r;
  await db.exec('ROLLBACK');
  caso('contestação de cobrança desconhecida fica para tentar de novo', r, 'contribuicao_nao_encontrada');
}

// Carência do repasse (repasse_carencia_dias): o repasse recém-criado não sai da fila; vencida a carência, sai.
{
  await db.exec('BEGIN');
  const id = (await db.query("INSERT INTO repasse (id_campanha, valor_bruto, valor_liquido, status) VALUES (3, 100, 95, 'pendente') RETURNING id_repasse")).rows[0].id_repasse;
  const antes = (await db.query("SELECT count(*)::int n FROM public.reservar_proximo_repasse('fake')")).rows[0].n;
  await db.query(`UPDATE repasse SET criado_em = NOW() - (public.config_numero('repasse_carencia_dias', 15) + 1) * INTERVAL '1 day' WHERE id_repasse = ${id}`);
  const depois = (await db.query("SELECT id_repasse FROM public.reservar_proximo_repasse('fake')")).rows[0]?.id_repasse;
  await db.exec('ROLLBACK');
  caso('repasse dentro da carência não sai da fila', antes, 0);
  caso('repasse depois da carência sai', depois, id);
}

const prod = await montarBancoDeProducao();
caso('conta comum, no banco de produção: 92037', await comoUsuario(prod, 18, 'SELECT * FROM public.listar_revisoes_pagamento()'), 'ERRO 92037');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
