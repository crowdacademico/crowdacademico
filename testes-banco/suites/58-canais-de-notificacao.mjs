// modelo_mensagem (01, [01-D]) e os dois canais de notificacao: e-mail e sino do painel. Cada evento sai pelos canais
// ligados; o sino nasce 'enviado', sem e-mail de destino e sem o token do link; a conta só marca como lido o próprio
// aviso; só quem gerencia a configuração muda o texto, e pode desligar até o que um fluxo exige (o admin decide).
import { comoUsuario, montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];

async function emTransacao(fn) {
  await db.exec('BEGIN');
  try {
    return await fn(async (sql) => (await db.query(sql)).rows);
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}

caso('seed: 23 modelos de e-mail e 21 do sino', await um(
  "SELECT count(*) FILTER (WHERE canal = 'email') || ' ' || count(*) FILTER (WHERE canal = 'interna') FROM modelo_mensagem"), '23 21');
caso('seed: verificação de conta e recuperação de senha são as únicas obrigatórias', await um(
  "SELECT string_agg(tipo_evento, ',' ORDER BY tipo_evento) FROM modelo_mensagem WHERE obrigatoria"), 'recuperacao_senha,verificacao_email');
caso('seed: verificação e recuperação não vão para o sino', await um(
  "SELECT count(*)::int FROM modelo_mensagem WHERE canal = 'interna' AND tipo_evento IN ('verificacao_email', 'recuperacao_senha')"), 0);
caso('seed: a demonstração já tem avisos no sino', Number(await um("SELECT count(*) FROM notificacao WHERE canal = 'interna'")) > 0, true);
caso('seed: todo aviso do sino nasce enviado e sem e-mail de destino', await um(
  "SELECT count(*)::int FROM notificacao WHERE canal = 'interna' AND (status <> 'enviado' OR email_destinatario IS NOT NULL)"), 0);

const enfileirar = (q, tipo, dados = '{}') => q(`SELECT public.enfileirar_notificacao(22, '${tipo}', '${dados}'::jsonb) AS id`);
const gravados = (q, tipo) => q(`SELECT canal, dados FROM notificacao WHERE id_usuario = 22 AND tipo_evento = '${tipo}' AND criado_em >= now() ORDER BY canal`);

caso('evento com os dois canais ligados grava e-mail e sino', await emTransacao(async (q) => {
  await enfileirar(q, 'campanha_aprovada', '{"titulo":"X"}');
  return (await gravados(q, 'campanha_aprovada')).map((r) => r.canal).join(',');
}), 'email,interna');
caso('sino desligado: só o e-mail', await emTransacao(async (q) => {
  await q("UPDATE modelo_mensagem SET ativo = FALSE WHERE tipo_evento = 'campanha_aprovada' AND canal = 'interna'");
  await enfileirar(q, 'campanha_aprovada');
  return (await gravados(q, 'campanha_aprovada')).map((r) => r.canal).join(',');
}), 'email');
caso('e-mail desligado: só o sino, e a função devolve o id dele', await emTransacao(async (q) => {
  await q("UPDATE modelo_mensagem SET ativo = FALSE WHERE tipo_evento = 'campanha_aprovada' AND canal = 'email'");
  const id = (await enfileirar(q, 'campanha_aprovada'))[0].id;
  const linhas = await q(`SELECT canal FROM notificacao WHERE id_notificacao = ${id}`);
  return `${linhas[0]?.canal} ${(await gravados(q, 'campanha_aprovada')).length}`;
}), 'interna 1');
caso('os dois desligados: nada gravado, devolve NULL', await emTransacao(async (q) => {
  await q("UPDATE modelo_mensagem SET ativo = FALSE WHERE tipo_evento = 'campanha_aprovada'");
  return `${(await enfileirar(q, 'campanha_aprovada'))[0].id} ${(await gravados(q, 'campanha_aprovada')).length}`;
}), 'null 0');
caso('o token do link vai no e-mail e nunca no sino', await emTransacao(async (q) => {
  await enfileirar(q, 'campanha_aprovada', '{"segredo":"abc"}');
  return (await gravados(q, 'campanha_aprovada')).map((r) => `${r.canal}:${r.dados.segredo ?? '-'}`).join(',');
}), 'email:abc,interna:-');
caso('a campanha nova de quem a pessoa segue vai só para o sino', await emTransacao(async (q) => {
  await enfileirar(q, 'nova_campanha_pesquisador');
  return (await gravados(q, 'nova_campanha_pesquisador')).map((r) => r.canal).join(',');
}), 'interna');

caso('obrigatória também se desliga (o admin decide), e o cadastro deixa de mandar o e-mail', await emTransacao(async (q) => {
  await q("UPDATE modelo_mensagem SET ativo = FALSE WHERE tipo_evento = 'verificacao_email'");
  return String((await enfileirar(q, 'verificacao_email'))[0].id);
}), 'null');
caso('texto vazio é recusado', await emTransacao(async (q) => {
  await q("UPDATE modelo_mensagem SET corpo = '  ' WHERE tipo_evento = 'campanha_aprovada' AND canal = 'email'");
  return 'OK';
}), 'ERRO 23514');
caso('sino pendente é recusado (só o e-mail entra na fila)', await emTransacao(async (q) => {
  await q("INSERT INTO notificacao (id_usuario, canal, tipo_evento, status) VALUES (22, 'interna', 'x', 'pendente')");
  return 'OK';
}), 'ERRO 23514');
caso('e-mail sem destinatário é recusado', await emTransacao(async (q) => {
  await q("INSERT INTO notificacao (id_usuario, canal, tipo_evento) VALUES (22, 'email', 'x')");
  return 'OK';
}), 'ERRO 23514');

const modelo = await um("SELECT id_modelo_mensagem FROM modelo_mensagem WHERE tipo_evento = 'campanha_aprovada' AND canal = 'email'");
caso('o admin muda o texto e liga/desliga', await comoUsuario(db, 1,
  `UPDATE modelo_mensagem SET titulo = 'Novo', corpo = 'Texto', ativo = FALSE, atualizado_em = now() WHERE id_modelo_mensagem = ${modelo}`), 'OK linhas=1');
caso('conta comum não muda o texto', await comoUsuario(db, 22,
  `UPDATE modelo_mensagem SET titulo = 'Novo' WHERE id_modelo_mensagem = ${modelo}`), 'OK linhas=0');
caso('nem o admin muda evento, canal ou obrigatória pelo app', await comoUsuario(db, 1,
  `UPDATE modelo_mensagem SET obrigatoria = TRUE WHERE id_modelo_mensagem = ${modelo}`), 'ERRO 42501');
caso('nem o admin cria modelo pelo app (evento novo entra por SQL)', await comoUsuario(db, 1,
  "INSERT INTO modelo_mensagem (tipo_evento, canal, titulo, corpo) VALUES ('x', 'email', 'a', 'b')"), 'ERRO 42501');
caso('a mudança do texto fica no registro de auditoria', await emTransacao(async (q) => {
  await q(`UPDATE modelo_mensagem SET titulo = 'Novo' WHERE id_modelo_mensagem = ${modelo}`);
  return Number((await q(`SELECT count(*) AS n FROM log_auditoria WHERE tabela = 'modelo_mensagem' AND operacao = 'UPDATE'`))[0].n);
}), 1);

const aviso = (await db.query("SELECT id_notificacao, id_usuario FROM notificacao WHERE canal = 'interna' ORDER BY id_notificacao LIMIT 1")).rows[0];
const emailDoDono = await um(`SELECT id_notificacao FROM notificacao WHERE canal = 'email' AND id_usuario = ${aviso.id_usuario} LIMIT 1`);
const outro = aviso.id_usuario === 22 ? 18 : 22;
caso('a conta marca como lido o próprio aviso', await comoUsuario(db, aviso.id_usuario,
  `UPDATE notificacao SET lida_em = now() WHERE id_notificacao = ${aviso.id_notificacao}`), 'OK linhas=1');
caso('não marca o aviso de outra pessoa', await comoUsuario(db, outro,
  `UPDATE notificacao SET lida_em = now() WHERE id_notificacao = ${aviso.id_notificacao}`), 'OK linhas=0');
caso('não mexe no próprio e-mail por aqui', await comoUsuario(db, aviso.id_usuario,
  `UPDATE notificacao SET lida_em = now() WHERE id_notificacao = ${emailDoDono}`), 'OK linhas=0');
caso('não muda outra coluna do aviso', await comoUsuario(db, aviso.id_usuario,
  `UPDATE notificacao SET status = 'falhou' WHERE id_notificacao = ${aviso.id_notificacao}`), 'ERRO 42501');
caso('cada conta lê só o próprio sino', await comoUsuario(db, outro,
  `SELECT 1 FROM notificacao WHERE canal = 'interna' AND id_usuario = ${aviso.id_usuario}`), 'OK linhas=0');

// Reenviar (RF-121): vai para o e-mail ATUAL da conta; conta excluída não recebe (91055).
const falhouPara22 = async (q) =>
  (await q(`INSERT INTO notificacao (id_usuario, email_destinatario, tipo_evento, status)
            VALUES (22, 'errado@exemplo.com', 'campanha_aprovada', 'falhou') RETURNING id_notificacao`))[0].id_notificacao;
caso('reenviar manda para o e-mail atual da conta, não para o antigo', await emTransacao(async (q) => {
  const id = await falhouPara22(q);
  await q("UPDATE usuario SET email = 'corrigido@exemplo.com' WHERE id_usuario = 22");
  await db.exec(`SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '1', true); SELECT public.reenviar_notificacao(${id}); RESET ROLE;`);
  const r = (await q(`SELECT status, email_destinatario FROM notificacao WHERE id_notificacao = ${id}`))[0];
  return `${r.status} ${r.email_destinatario}`;
}), 'pendente corrigido@exemplo.com');
caso('reenviar e-mail de conta excluída é recusado', await emTransacao(async (q) => {
  const id = await falhouPara22(q);
  await q('UPDATE usuario SET deletado = TRUE WHERE id_usuario = 22');
  await db.exec(`SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '1', true); SELECT public.reenviar_notificacao(${id});`);
  return 'OK';
}), 'ERRO 91055');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
