// Boleto: nasce desligado (91053), só em campanha flexível (90007), tarifa fixa por cima do valor e
// corrigida pela real, e a devolução que o provedor conclui depois do reembolso manual fecha a contribuição.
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
const FLEX = await um("SELECT id_campanha FROM campanha WHERE status = 'ativo' AND modelo = 'flexivel' AND (data_fim IS NULL OR data_fim > NOW()) AND data_inicio <= NOW() ORDER BY 1 LIMIT 1");
const AON = await um("SELECT id_campanha FROM campanha WHERE status = 'ativo' AND modelo = 'all-or-nothing' AND data_fim > NOW() AND data_inicio <= NOW() ORDER BY 1 LIMIT 1");
const inserir = (camp, cob) =>
  `INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, id_transacao_api, provedor) VALUES (${camp}, 12, 100, 'boleto', '${cob}', 'fake') RETURNING id_contribuicao`;
const ligar = "UPDATE configuracoes SET valor = 'true' WHERE chave = 'boleto_habilitado' AND id_usuario IS NULL";

caso('boleto nasce desligado: 91053', await tx(() => db.query(inserir(FLEX, 'b1'))), 'ERRO 91053');
caso('boleto no tudo-ou-nada: 90007 (só Pix)', await tx(async () => { await db.exec(ligar); return db.query(inserir(AON, 'b1')); }), 'ERRO 90007');
caso('boleto ligado, flexível: tarifa fixa por cima (R$ 100 + 1,99)', await tx(async () => {
  await db.exec(ligar);
  const id = (await db.query(inserir(FLEX, 'b1'))).rows[0].id_contribuicao;
  return um(`SELECT valor + taxa_pagamento FROM contribuicao WHERE id_contribuicao = ${id}`);
}), '101.99');
caso('tarifa real do boleto corrige a contribuição e o parâmetro do boleto, não o do Pix', await tx(async () => {
  await db.exec(ligar);
  const id = (await db.query(inserir(FLEX, 'b1'))).rows[0].id_contribuicao;
  await db.query(`SELECT public.ajustar_tarifa_pagamento(${id}, 0.99)`);
  const t = await um(`SELECT taxa_pagamento FROM contribuicao WHERE id_contribuicao = ${id}`);
  const b = await um("SELECT valor FROM configuracoes WHERE chave = 'taxa_pagamento_boleto' AND id_usuario IS NULL");
  const p = await um("SELECT valor FROM configuracoes WHERE chave = 'taxa_pagamento_pix' AND id_usuario IS NULL");
  return `${t} boleto=${b} pix=${p}`;
}), '0.99 boleto=0.99 pix=1.99');
caso('devolução concluída pelo provedor depois do reembolso manual: vira devolvida', await tx(async () => {
  await db.exec(ligar);
  const id = (await db.query(inserir(FLEX, 'b2'))).rows[0].id_contribuicao;
  await db.exec(replica(`UPDATE contribuicao SET status = 'reembolso_manual' WHERE id_contribuicao = ${id}`));
  const ev = await um("SELECT id_evento FROM public.registrar_evento_pagamento('fake', 'evt_b2', 'cobranca_estornada', '{}'::jsonb)");
  const r = await um(`SELECT public.aplicar_evento_pagamento(${ev}, 'fake', 'b2', 'reembolsado', 100)`);
  return `${r} | ${await um(`SELECT status FROM contribuicao WHERE id_contribuicao = ${id}`)}`;
}), 'aplicado | devolvido');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
