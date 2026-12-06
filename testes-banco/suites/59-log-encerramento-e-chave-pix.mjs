// Logs: (1) a troca de situação de um pedido de encerramento entra no log (é o que o "Ver log" da tela mostra);
// (2) a chave Pix cifrada nunca entra no log, como a senha e o CPF.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0])[0];

// (1) O seed cancela um pedido de encerramento: isso já tem de estar no log.
caso(
  'o cancelamento de pedido do seed está no log',
  await um(`SELECT count(*)::int > 0 FROM log_auditoria WHERE tabela = 'solicitacao_encerramento' AND operacao = 'UPDATE' AND 'status' = ANY(campos_alterados)`),
  true,
);
caso(
  'o log do pedido guarda a situação de antes e a de depois',
  await um(`SELECT dados_anteriores->>'status' || '>' || (dados_novos->>'status') FROM log_auditoria WHERE tabela = 'solicitacao_encerramento' ORDER BY id_log LIMIT 1`),
  'pendente>cancelado',
);

// (2) Trocar a chave Pix de um pesquisador: o log diz QUE mudou, nunca o valor.
const dono = await um(`SELECT min(id_usuario) FROM perfil_pesquisador WHERE chave_pix_criptografada IS NOT NULL`);
await db.exec(`UPDATE perfil_pesquisador SET chave_pix_criptografada = chave_pix_criptografada || 'x' WHERE id_usuario = ${dono}`);
const ultimo = `SELECT * FROM log_auditoria WHERE tabela = 'perfil_pesquisador' AND identidade_registro = '${dono}' ORDER BY id_log DESC LIMIT 1`;
caso('a troca da chave Pix gera linha no log, com o nome do campo', await um(`SELECT 'chave_pix_criptografada' = ANY(campos_alterados) FROM (${ultimo}) l`), true);
caso('o valor novo da chave Pix não está no log', await um(`SELECT dados_novos ? 'chave_pix_criptografada' FROM (${ultimo}) l`), false);
caso('o valor antigo da chave Pix não está no log', await um(`SELECT dados_anteriores ? 'chave_pix_criptografada' FROM (${ultimo}) l`), false);

// Telas de pagamento: log só na troca de situação; a conferência automática não grava; o token de sessão
// da contribuição e o payload do aviso nunca entram.
const contagem = (tabela) => um(`SELECT count(*)::int FROM log_auditoria WHERE tabela = '${tabela}'`);
const idContrib = await um(`SELECT min(id_contribuicao) FROM contribuicao WHERE status = 'pendente'`);
let antes = await contagem('contribuicao');
await db.exec(`UPDATE contribuicao SET reconciliada_em = now() WHERE id_contribuicao = ${idContrib}`);
caso('conferência automática (reconciliada_em) não grava log', (await contagem('contribuicao')) - antes, 0);
await db.exec(`UPDATE contribuicao SET token_sessao = coalesce(token_sessao, gen_random_uuid()), status = 'expirado' WHERE id_contribuicao = ${idContrib}`);
caso('troca de situação da contribuição grava 1 linha', (await contagem('contribuicao')) - antes, 1);
caso(
  'o log da contribuição não guarda o token de sessão',
  await um(`SELECT (dados_novos ? 'token_sessao') OR (dados_anteriores ? 'token_sessao') FROM log_auditoria WHERE tabela = 'contribuicao' ORDER BY id_log DESC LIMIT 1`),
  false,
);
const idRepasse = await um(`SELECT min(id_repasse) FROM repasse WHERE status = 'pendente'`);
if (idRepasse) {
  antes = await contagem('repasse');
  await db.exec(`UPDATE repasse SET proxima_tentativa_em = now() WHERE id_repasse = ${idRepasse}`);
  caso('repasse: mudar só a próxima tentativa não grava log', (await contagem('repasse')) - antes, 0);
  await db.exec(`UPDATE repasse SET status = 'processando', proxima_tentativa_em = now() + interval '10 minutes' WHERE id_repasse = ${idRepasse}`);
  caso('repasse: troca de situação grava 1 linha', (await contagem('repasse')) - antes, 1);
} else console.log('- seed sem repasse pendente: casos do repasse pulados');
const idEvento = await um(`SELECT min(id_evento_pagamento) FROM evento_pagamento WHERE resolvido_em IS NULL`);
if (idEvento) {
  antes = await contagem('evento_pagamento');
  await db.exec(`UPDATE evento_pagamento SET erro_processamento = 'teste' WHERE id_evento_pagamento = ${idEvento}`);
  caso('aviso do provedor: mudar só o erro não grava log', (await contagem('evento_pagamento')) - antes, 0);
  await db.exec(`UPDATE evento_pagamento SET resolvido_em = now(), resolvido_por = 1 WHERE id_evento_pagamento = ${idEvento}`);
  caso('aviso do provedor: a baixa grava 1 linha, sem o payload', await um(`SELECT count(*)::int || '/' || bool_or(dados_novos ? 'payload')::text FROM log_auditoria WHERE tabela = 'evento_pagamento'`), `${antes + 1}/false`);
} else console.log('- seed sem aviso em aberto: casos do aviso pulados');

// Limite da contestação: acima do parâmetro, recusa (90003).
await db.exec(`UPDATE configuracoes SET valor = '10' WHERE chave = 'limite_caracteres_contestacao'`);
let erro = 'OK';
try {
  await db.exec(`UPDATE denuncia SET contestacao = repeat('a', 11) WHERE id_denuncia = (SELECT min(id_denuncia) FROM denuncia WHERE contestacao IS NOT NULL)`);
} catch (e) { erro = 'ERRO ' + e.code; }
caso('contestação acima do limite do parâmetro é recusada', erro, 'ERRO 90003');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
