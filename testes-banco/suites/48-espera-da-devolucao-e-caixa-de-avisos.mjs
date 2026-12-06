// Espera da devolução e caixa de avisos do provedor:
//  - registrar_falha_estorno com p_aguardando grava 'estorno_aguardando_provedor', não 'estorno_falhou', e conta tentativa;
//  - eventos_para_reprocessar só devolve aviso parado há mais que a espera, e marca vencido depois do prazo;
//  - mandar_evento_para_revisao põe em revisão manual uma vez só e não mexe em aviso já processado.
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

// Uma contribuição 'a_devolver' qualquer, criada direto (o caminho até ela é testado na suíte 37).
const aDevolver = async () => {
  const camp = await um("SELECT id_campanha FROM campanha WHERE status = 'ativo' ORDER BY 1 LIMIT 1");
  await db.exec(replica(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, id_transacao_api, provedor, status)
    VALUES (${camp}, 12, 50, 'pix', 'cob-espera', 'fake', 'a_devolver')`));
  return um("SELECT id_contribuicao FROM contribuicao WHERE id_transacao_api = 'cob-espera'");
};

caso('espera do provedor: histórico diz "aguardando", conta a tentativa e reagenda', await tx(async () => {
  const id = await aDevolver();
  const decisao = await um(`SELECT public.registrar_falha_estorno(${id}, 'Devolução pedida ao provedor; aguardando ele concluir.', true, 50, true)`);
  const evento = await um(`SELECT evento FROM auditoria_financeira WHERE id_contribuicao = ${id} ORDER BY id_auditoria DESC LIMIT 1`);
  const t = await um(`SELECT tentativas_estorno FROM contribuicao WHERE id_contribuicao = ${id}`);
  return `${decisao} | ${evento} | ${t}`;
}), 'reagendado | estorno_aguardando_provedor (tentativa 1) | 1');

caso('falha de verdade: continua "estorno_falhou" com o motivo', await tx(async () => {
  const id = await aDevolver();
  await db.query(`SELECT public.registrar_falha_estorno(${id}, 'RECUSADO: banco recusou', true, 50)`);
  return um(`SELECT evento FROM auditoria_financeira WHERE id_contribuicao = ${id} ORDER BY id_auditoria DESC LIMIT 1`);
}), 'estorno_falhou (tentativa 1): RECUSADO: banco recusou');

caso('espera que nunca termina também acaba em reembolso manual', await tx(async () => {
  const id = await aDevolver();
  await db.exec(replica(`UPDATE contribuicao SET tentativas_estorno = 7 WHERE id_contribuicao = ${id}`));
  const decisao = await um(`SELECT public.registrar_falha_estorno(${id}, 'aguardando', true, 50, true)`);
  return `${decisao} | ${await um(`SELECT status FROM contribuicao WHERE id_contribuicao = ${id}`)}`;
}), 'reembolso_manual | reembolso_manual');

// Caixa de avisos.
const aviso = (id, recebidoHa, processado = false) =>
  `INSERT INTO evento_pagamento (provedor, id_evento_externo, tipo_evento, payload, recebido_em, processado_em)
   VALUES ('fake', '${id}', 'TESTE', '{"id":"${id}"}', NOW() - INTERVAL '${recebidoHa}', ${processado ? 'NOW()' : 'NULL'})`;

caso('reprocessar: só o aviso parado há mais que a espera; vencido depois do prazo', await tx(async () => {
  await db.exec(aviso('agora', '1 minute'));
  await db.exec(aviso('meia-hora', '30 minutes'));
  await db.exec(aviso('dois-dias', '2 days'));
  await db.exec(aviso('feito', '2 days', true));
  const r = await db.query("SELECT e.id_evento_externo, x.vencido FROM public.eventos_para_reprocessar('fake') x JOIN evento_pagamento e USING (id_evento_pagamento) WHERE e.tipo_evento = 'TESTE' ORDER BY e.recebido_em");
  return r.rows.map((l) => `${l.id_evento_externo}:${l.vencido}`).join(',');
}), 'dois-dias:true,meia-hora:false');

caso('reprocessar: só do provedor pedido', await tx(async () => {
  await db.exec(aviso('outro', '30 minutes').replace("'fake'", "'asaas'"));
  return um("SELECT count(*) FROM public.eventos_para_reprocessar('fake') x JOIN evento_pagamento e USING (id_evento_pagamento) WHERE e.id_evento_externo = 'outro'");
}), '0');

caso('mandar para revisão: muda uma vez, guarda o motivo, sai da fila de reprocessar', await tx(async () => {
  await db.exec(aviso('sem-dono', '2 days'));
  const id = await um("SELECT id_evento_pagamento FROM evento_pagamento WHERE id_evento_externo = 'sem-dono'");
  const primeira = await um(`SELECT public.mandar_evento_para_revisao(${id}, 'Dinheiro recebido sem contribuição')`);
  const segunda = await um(`SELECT public.mandar_evento_para_revisao(${id}, 'outro motivo')`);
  const motivo = await um(`SELECT erro_processamento FROM evento_pagamento WHERE id_evento_pagamento = ${id}`);
  const naFila = await um(`SELECT count(*) FROM public.eventos_para_reprocessar('fake') WHERE id_evento_pagamento = ${id}`);
  return `${primeira} | ${segunda} | ${motivo} | ${naFila}`;
}), 'true | false | Dinheiro recebido sem contribuição | 0');

caso('mandar para revisão: aviso já processado não muda', await tx(async () => {
  await db.exec(aviso('ja-feito', '2 days', true));
  const id = await um("SELECT id_evento_pagamento FROM evento_pagamento WHERE id_evento_externo = 'ja-feito'");
  return um(`SELECT public.mandar_evento_para_revisao(${id}, 'x')`);
}), 'false');

caso('prazos vêm de configuracoes', await tx(async () => {
  await db.exec("UPDATE configuracoes SET valor = '72' WHERE chave = 'webhook_reprocessar_horas' AND id_usuario IS NULL");
  await db.exec(aviso('dois-dias-b', '2 days'));
  return um("SELECT x.vencido FROM public.eventos_para_reprocessar('fake') x JOIN evento_pagamento e USING (id_evento_pagamento) WHERE e.id_evento_externo = 'dois-dias-b'");
}), 'false');

// Eventos de Pagamento: o evento em revisão mostra o valor, o sentido do dinheiro e o arrecadado atual.
caso('revisão de pagamento recebido: valor, "entrada" e o arrecadado atual da campanha', await tx(async () => {
  const camp = await um("SELECT id_campanha FROM campanha WHERE status = 'ativo' ORDER BY 1 LIMIT 1");
  await db.exec(replica(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, id_transacao_api, provedor, status)
    VALUES (${camp}, 12, 42, 'pix', 'cob-vencida', 'fake', 'expirado')`));
  const ev = await um("SELECT id_evento FROM public.registrar_evento_pagamento('fake', 'evt-vencida', 'cobranca_confirmada', '{}'::jsonb)");
  const r = await um(`SELECT public.aplicar_evento_pagamento(${ev}, 'fake', 'cob-vencida', 'confirmado')`);
  const admin = await um("SELECT up.id_usuario FROM usuario_papel up JOIN papel p USING (id_papel) WHERE p.codigo = 'admin' ORDER BY 1 LIMIT 1");
  await db.query(`SELECT set_config('app.id_usuario_atual', '${admin}', true)`);
  const l = (await db.query(`SELECT valor, sentido, arrecadado FROM public.listar_revisoes_pagamento() WHERE id_evento_pagamento = ${ev}`)).rows[0];
  const arrecadado = await um(`SELECT valor_bruto_arrecadado FROM campanha WHERE id_campanha = ${camp}`);
  return `${r} | ${l.valor} ${l.sentido} | arrecadado igual ao da campanha: ${l.arrecadado === arrecadado}`;
}), 'revisao_manual | 42.00 entrada | arrecadado igual ao da campanha: true');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
