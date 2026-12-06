// Repasse em erro que o provedor diz que pagou: marcar_repasse_pago (erro -> concluido, contribuições ->
// repassado, aviso em revisão recebe baixa); reenfileirar com transferência que falhou libera o provedor; dar baixa vale
// também para aviso em "tentar de novo"; o webhook continua sem poder concluir um repasse em erro.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const comoAdmin = async (comando) => {
  await db.exec("SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '1', true);");
  try {
    await db.exec('SAVEPOINT s');
    await db.query(comando);
    return 'OK';
  } catch (e) {
    await db.exec('ROLLBACK TO SAVEPOINT s');
    return 'ERRO ' + e.code;
  } finally {
    await db.exec('RESET ROLE');
  }
};

const repasseErro = await um("SELECT id_repasse FROM repasse WHERE status = 'erro' ORDER BY id_repasse LIMIT 1");
const eventoRevisao = await um(`SELECT e.id_evento_pagamento FROM evento_pagamento e JOIN auditoria_financeira a USING (id_evento_pagamento)
  WHERE a.id_repasse = ${repasseErro} AND e.revisao_manual_em IS NOT NULL AND e.processado_em IS NULL LIMIT 1`);
caso('o seed tem um repasse em erro com aviso em revisão manual', eventoRevisao !== undefined, true);

await db.exec('BEGIN');
caso('marcar como pago sem observação', await comoAdmin(`SELECT public.marcar_repasse_pago(${repasseErro}, '  ')`), 'ERRO 90034');
await db.exec('ROLLBACK');

await db.exec('BEGIN');
caso('marcar como pago', await comoAdmin(`SELECT public.marcar_repasse_pago(${repasseErro}, 'Conferido no painel do provedor: transferência concluída.')`), 'OK');
caso('repasse vira concluido com data', await um(`SELECT status || ':' || (repassado_em IS NOT NULL) FROM repasse WHERE id_repasse = ${repasseErro}`), 'concluido:true');
caso('nenhuma contribuição do repasse fica confirmada', await um(`SELECT count(*) FROM contribuicao WHERE id_repasse = ${repasseErro} AND status = 'confirmado'`), '0');
caso('o aviso em revisão recebe baixa', await um(`SELECT processado_em IS NOT NULL FROM evento_pagamento WHERE id_evento_pagamento = ${eventoRevisao}`), 'true');
caso('auditoria com quem marcou', await um(`SELECT count(*) FROM auditoria_financeira WHERE id_repasse = ${repasseErro} AND evento LIKE '%marcado como pago%' AND id_usuario_responsavel = 1`), '1');
caso('marcar de novo: já não está em erro', await comoAdmin(`SELECT public.marcar_repasse_pago(${repasseErro}, 'de novo')`), 'ERRO 91049');
await db.exec('ROLLBACK');

await db.exec('BEGIN');
caso('usuário sem permissão não marca', await (async () => {
  await db.exec("SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '8', true);");
  await db.exec('SAVEPOINT s');
  try { await db.query(`SELECT public.marcar_repasse_pago(${repasseErro}, 'tentativa')`); return 'OK'; } catch (e) { await db.exec('ROLLBACK TO SAVEPOINT s'); return 'ERRO ' + e.code; } finally { await db.exec('RESET ROLE'); }
})(), 'ERRO 92037');
await db.exec('ROLLBACK');

await db.exec('BEGIN');
caso('webhook não conclui repasse em erro', await (async () => {
  try { await db.query(`SELECT public.concluir_repasse(${repasseErro})`); return 'OK'; } catch (e) { return 'ERRO ' + e.code; }
})(), 'ERRO 91039');
await db.exec('ROLLBACK');

await db.exec('BEGIN');
caso('reenfileirar com transferência que falhou', await comoAdmin(`SELECT public.reenfileirar_repasse(${repasseErro}, 'Chave Pix corrigida pelo pesquisador.')`), 'OK');
caso('o repasse fica livre do provedor antigo', await um(`SELECT status || ':' || COALESCE(provedor, 'livre') FROM repasse WHERE id_repasse = ${repasseErro}`), 'pendente:livre');
await db.exec('ROLLBACK');

const eventoTentar = await um('SELECT id_evento_pagamento FROM evento_pagamento WHERE processado_em IS NULL AND revisao_manual_em IS NULL AND erro_processamento IS NOT NULL LIMIT 1');
await db.exec('BEGIN');
caso('dar baixa num aviso em "tentar de novo"', await comoAdmin(`SELECT public.resolver_revisao_pagamento(${eventoTentar}, 'Conferido no provedor: aviso de teste, nada a aplicar.')`), 'OK');
caso('o aviso fica processado', await um(`SELECT processado_em IS NOT NULL FROM evento_pagamento WHERE id_evento_pagamento = ${eventoTentar}`), 'true');
caso('baixa de novo: já processado', await comoAdmin(`SELECT public.resolver_revisao_pagamento(${eventoTentar}, 'de novo')`), 'ERRO 91049');
await db.exec('ROLLBACK');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
