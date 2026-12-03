// Sincronizar as tarifas com o provedor (sincronizar_tarifas_provedor, 05): grava nos 4 parâmetros
// o que o provedor cobra hoje, só o que mudou, com a troca no log de auditoria; valor absurdo é recusado sem mudar nada.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const valores = () =>
  um(`SELECT string_agg(chave || '=' || valor, ' ' ORDER BY chave) FROM configuracoes
      WHERE id_usuario IS NULL AND chave IN ('taxa_pagamento_pix','taxa_pagamento_boleto','taxa_cartao_percentual','taxa_cartao_fixa')`);

async function emTransacao(passos) {
  await db.exec('BEGIN');
  try {
    return await passos();
  } catch (e) {
    return 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  } finally {
    await db.exec('ROLLBACK');
  }
}

caso('grava as 4 tarifas novas (o fim do desconto do Asaas)', await emTransacao(async () => {
  await db.query('SELECT public.sincronizar_tarifas_provedor(1.99, 1.99, 2.99, 0.49)');
  return valores();
}), 'taxa_cartao_fixa=0.49 taxa_cartao_percentual=2.99 taxa_pagamento_boleto=1.99 taxa_pagamento_pix=1.99');

caso('repetir com os mesmos valores não troca nada (devolve 0)', await emTransacao(async () => {
  await db.query('SELECT public.sincronizar_tarifas_provedor(0.99, 0.99, 1.99, 0.49)');
  return um('SELECT public.sincronizar_tarifas_provedor(0.99, 0.99, 1.99, 0.49)');
}), 0);

caso('percentual de 100% ou mais é recusado (90036)', await emTransacao(() =>
  db.query('SELECT public.sincronizar_tarifas_provedor(0.99, 0.99, 100, 0.49)')), 'ERRO 90036');

caso('tarifa negativa é recusada (90036)', await emTransacao(() =>
  db.query('SELECT public.sincronizar_tarifas_provedor(-1, 0.99, 1.99, 0.49)')), 'ERRO 90036');

caso('a troca fica no log de auditoria', await emTransacao(async () => {
  const antes = Number(await um("SELECT count(*) FROM log_auditoria WHERE tabela = 'configuracoes'"));
  await db.query('SELECT public.sincronizar_tarifas_provedor(1.49, 0.99, 1.99, 0.49)');
  const depois = Number(await um("SELECT count(*) FROM log_auditoria WHERE tabela = 'configuracoes'"));
  return depois > antes;
}), true);

caso('o app_nestjs pode chamar; o PUBLIC não', await um(`SELECT
  has_function_privilege('app_nestjs', 'public.sincronizar_tarifas_provedor(numeric,numeric,numeric,numeric)', 'EXECUTE')
  AND NOT has_function_privilege('public', 'public.sincronizar_tarifas_provedor(numeric,numeric,numeric,numeric)', 'EXECUTE')`), true);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
