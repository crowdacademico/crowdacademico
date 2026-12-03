// Fila de e-mails (DOCUMENTACAO_BD.md [05-Q]): enfileirar, reservar, concluir, falhar com espera crescente, reenviar e
// cancelar (RF-121), e os gatilhos que põem e-mail na fila quando a campanha, a contribuição, o pedido de
// encerramento, o pesquisador ou a contestação mudam de situação.
import { montarBanco, montarBancoDeProducao, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
// Um caso inteiro numa transação desfeita no fim, como postgres (os gatilhos rodam igual ao uso real).
const emTransacao = async (fn) => {
  await db.exec('BEGIN');
  try {
    return await fn(async (s) => (await db.query(s)).rows);
  } catch (e) {
    return 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  } finally {
    await db.exec('ROLLBACK');
  }
};
const um = async (s) => Object.values((await db.query(s)).rows[0] ?? {})[0];

const comum = await um(`SELECT u.id_usuario FROM usuario u WHERE NOT u.deletado AND NOT EXISTS (
  SELECT 1 FROM usuario_papel up JOIN papel p ON p.id_papel = up.id_papel WHERE up.id_usuario = u.id_usuario AND p.codigo <> 'usuario')
  ORDER BY u.id_usuario LIMIT 1`);

// --- O seed -------------------------------------------------------------------------------------------------------
caso('o seed não deixa e-mail vencido na fila (o worker não dispara tudo ao subir)',
  await um("SELECT count(*) FROM notificacao WHERE status = 'pendente' AND proxima_tentativa_em <= NOW()"), 0);
caso('o seed mostra as quatro situações', await um("SELECT string_agg(DISTINCT status::text, ',' ORDER BY status::text) FROM notificacao"),
  'cancelado,enviado,falhou,pendente');
caso('as funções chamadas pelo seed puseram e-mails de verdade na fila (devoluções, metas, rejeições)',
  await um("SELECT count(DISTINCT tipo_evento) >= 6 FROM notificacao WHERE provedor = 'seed'"), true);
caso('nenhum e-mail do seed guarda link com token', await um("SELECT count(*) FROM notificacao WHERE dados ? 'segredo'"), 0);

// Nasce ligado também na demonstração (a trava EMAIL_REDIRECIONAR_PARA protege os testes).
caso('na demonstração o envio de e-mail nasce ligado, como em produção',
  await um("SELECT valor FROM configuracoes WHERE chave = 'tarefa_envio_email_ligada'"), 'true');

// --- Enfileirar --------------------------------------------------------------------------------------------------
caso('enfileirar copia o e-mail e o nome da conta', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  const n = (await q(`SELECT n.status, n.email_destinatario = u.email AS mesmo, n.dados->>'nome' = u.nome AS nome
    FROM notificacao n JOIN usuario u ON u.id_usuario = n.id_usuario WHERE n.id_notificacao = ${id}`))[0];
  return `${n.status} ${n.mesmo} ${n.nome}`;
}), 'pendente true true');
caso('conta excluída não recebe e-mail (NULL, nada gravado)', await emTransacao(async (q) => {
  await q(`UPDATE usuario SET deletado = TRUE, deletado_em = NOW() WHERE id_usuario = ${comum}`);
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  return String(id);
}), 'null');
caso('o app_nestjs enfileira', await comoUsuario(db, null, `SELECT public.enfileirar_notificacao(${comum}, 'recuperacao_senha', '{"minutos":30}')`), 'OK linhas=0');
caso('o app_nestjs não chama o enfileirador de doadores (só os gatilhos)',
  await comoUsuario(db, null, "SELECT public.enfileirar_notificacao_doadores(1, 'campanha_sucesso')"), 'ERRO 42501');
caso('o app_nestjs não chama o enfileirador de seguidores',
  await comoUsuario(db, null, "SELECT public.enfileirar_notificacao_seguidores(1, 'nova_atualizacao')"), 'ERRO 42501');

// --- Worker ------------------------------------------------------------------------------------------------------
caso('reservar pega o que venceu, conta a tentativa e segura o e-mail', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  const r = (await q('SELECT * FROM public.reservar_proxima_notificacao()'))[0];
  const depois = (await q(`SELECT tentativas, proxima_tentativa_em > NOW() AS segura FROM notificacao WHERE id_notificacao = ${id}`))[0];
  const deNovo = await q('SELECT * FROM public.reservar_proxima_notificacao()');
  return `${r.id_notificacao === id} ${depois.tentativas} ${depois.segura} ${deNovo.length}`;
}), 'true 1 true 0');
caso('reservar não pega quem espera nova tentativa', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  await q(`UPDATE notificacao SET proxima_tentativa_em = NOW() + INTERVAL '1 hour' WHERE id_notificacao = ${id}`);
  return (await q('SELECT * FROM public.reservar_proxima_notificacao()')).length;
}), 0);
caso('o Rodar agora do Campo de Testes (ignorar a espera) pega quem espera nova tentativa', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  await q(`UPDATE notificacao SET proxima_tentativa_em = NOW() + INTERVAL '1 hour' WHERE id_notificacao = ${id}`);
  await q(`UPDATE notificacao SET proxima_tentativa_em = NOW() + INTERVAL '1 hour' WHERE status = 'pendente'`);
  const normal = (await q('SELECT * FROM public.reservar_proxima_notificacao(FALSE)')).length;
  const forcado = (await q('SELECT * FROM public.reservar_proxima_notificacao(TRUE)')).length;
  return `${normal} ${forcado}`;
}), '0 1');
caso('concluir marca enviado, guarda assunto e id do provedor e apaga o link', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'verificacao_email', '{"segredo":"v1:x"}') AS id`))[0].id;
  await q(`SELECT public.concluir_notificacao(${id}, 'Confirme o seu e-mail', 'brevo', 'msg-1')`);
  const n = (await q(`SELECT status, assunto, provedor, id_mensagem_provedor, dados ? 'segredo' AS tem, enviado_em IS NOT NULL AS quando FROM notificacao WHERE id_notificacao = ${id}`))[0];
  return `${n.status} ${n.assunto} ${n.provedor} ${n.id_mensagem_provedor} ${n.tem} ${n.quando}`;
}), 'enviado Confirme o seu e-mail brevo msg-1 false true');
caso('falha recuperável volta para a fila com espera (5 min na 1ª)', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  await q('SELECT * FROM public.reservar_proxima_notificacao()');
  const r = (await q(`SELECT public.falhar_notificacao(${id}, 'Assunto', 'rede caiu', TRUE, 'brevo') AS r`))[0].r;
  const n = (await q(`SELECT status, ultimo_erro, round(extract(epoch FROM proxima_tentativa_em - NOW()) / 60) AS minutos FROM notificacao WHERE id_notificacao = ${id}`))[0];
  return `${r} ${n.status} ${n.ultimo_erro} ${n.minutos}`;
}), 'pendente pendente rede caiu 5');
caso('a espera dobra a cada tentativa (3ª: 20 min)', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  await q(`UPDATE notificacao SET tentativas = 3 WHERE id_notificacao = ${id}`);
  await q(`SELECT public.falhar_notificacao(${id}, NULL, 'rede caiu', TRUE, 'brevo')`);
  return um(`SELECT round(extract(epoch FROM proxima_tentativa_em - NOW()) / 60) FROM notificacao WHERE id_notificacao = ${id}`);
}), 20);
caso('tentativas esgotadas (email_max_tentativas, 5): falhou', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  await q(`UPDATE notificacao SET tentativas = 5 WHERE id_notificacao = ${id}`);
  return (await q(`SELECT public.falhar_notificacao(${id}, NULL, 'rede caiu', TRUE, 'brevo') AS r`))[0].r;
}), 'falhou');
caso('falha não recuperável: falhou na hora', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'pesquisador_reativado') AS id`))[0].id;
  return (await q(`SELECT public.falhar_notificacao(${id}, NULL, 'endereço recusado', FALSE, 'brevo') AS r`))[0].r;
}), 'falhou');
caso('falhar o que já saiu: ignorado', await emTransacao(async (q) => {
  const id = await um("SELECT id_notificacao FROM notificacao WHERE status = 'enviado' LIMIT 1");
  return (await q(`SELECT public.falhar_notificacao(${id}, NULL, 'x', TRUE, 'brevo') AS r`))[0].r;
}), 'ignorado');

// --- Tratamento manual (RF-121) ------------------------------------------------------------------------------------
const falhou1 = await um("SELECT id_notificacao FROM notificacao WHERE status = 'falhou' ORDER BY id_notificacao LIMIT 1");
const enviado1 = await um("SELECT id_notificacao FROM notificacao WHERE status = 'enviado' ORDER BY id_notificacao LIMIT 1");
const pendente1 = await um("SELECT id_notificacao FROM notificacao WHERE status = 'pendente' ORDER BY id_notificacao LIMIT 1");
caso('reenviar sem permissão: 92039', await comoUsuario(db, comum, `SELECT public.reenviar_notificacao(${falhou1})`), 'ERRO 92039');
caso('o admin reenvia o que falhou', await comoUsuario(db, 1, `SELECT public.reenviar_notificacao(${falhou1})`), 'OK linhas=0');
caso('reenviar volta para a fila agora, com as tentativas zeradas', await emTransacao(async (q) => {
  await q("SELECT set_config('app.id_usuario_atual', '1', true)");
  await q(`SELECT public.reenviar_notificacao(${falhou1})`);
  const n = (await q(`SELECT status, tentativas, ultimo_erro FROM notificacao WHERE id_notificacao = ${falhou1}`))[0];
  return `${n.status} ${n.tentativas} ${n.ultimo_erro}`;
}), 'pendente 0 null');
caso('enviado não se reenvia: 91054', await comoUsuario(db, 1, `SELECT public.reenviar_notificacao(${enviado1})`), 'ERRO 91054');
caso('e-mail que não existe: 90039', await comoUsuario(db, 1, 'SELECT public.reenviar_notificacao(999999)'), 'ERRO 90039');
caso('cancelar sem permissão: 92039', await comoUsuario(db, comum, `SELECT public.cancelar_notificacao(${pendente1})`), 'ERRO 92039');
caso('o admin cancela o que está na fila', await comoUsuario(db, 1, `SELECT public.cancelar_notificacao(${pendente1})`), 'OK linhas=0');
caso('enviado não se cancela: 91054', await comoUsuario(db, 1, `SELECT public.cancelar_notificacao(${enviado1})`), 'ERRO 91054');
caso('cancelar apaga o link', await emTransacao(async (q) => {
  const id = (await q(`SELECT public.enfileirar_notificacao(${comum}, 'verificacao_email', '{"segredo":"v1:x"}') AS id`))[0].id;
  await q("SELECT set_config('app.id_usuario_atual', '1', true)");
  await q(`SELECT public.cancelar_notificacao(${id})`);
  return um(`SELECT status || ' ' || (dados ? 'segredo') FROM notificacao WHERE id_notificacao = ${id}`);
}), 'cancelado false');
// Banco como em produção (bloco "modo produção" do deploy, comum.mjs).
const producao = await montarBancoDeProducao();
const leitura = async (u, sql) => {
  await producao.exec('BEGIN');
  await producao.exec('SET LOCAL ROLE app_nestjs');
  await producao.query(`select set_config('app.id_usuario_atual','${u}',true)`);
  const n = Number((await producao.query(sql)).rows[0].n);
  await producao.exec('ROLLBACK');
  return n;
};
caso('em produção, cada conta lê só os próprios e-mails; o admin lê todos',
  `${await leitura(comum, `SELECT count(*) AS n FROM notificacao WHERE id_usuario <> ${comum}`)} ${await leitura(1, 'SELECT count(*) AS n FROM notificacao') === Number(await um('SELECT count(*) FROM notificacao'))}`, '0 true');

// --- Gatilhos ------------------------------------------------------------------------------------------------------
const novos = (q, tipo) => q(`SELECT n.* FROM notificacao n WHERE n.tipo_evento = '${tipo}' AND n.provedor IS NULL AND n.status = 'pendente' AND n.criado_em >= now()`);
caso('aprovar a campanha avisa o dono (RF-105)', await emTransacao(async (q) => {
  const c = (await q("SELECT id_campanha, id_usuario FROM campanha WHERE status = 'aguardando_aprovacao' ORDER BY id_campanha LIMIT 1"))[0];
  await q("SELECT set_config('app.id_usuario_atual', '1', true)");
  await q(`UPDATE campanha SET status = 'ativo', id_admin = 1, aprovado_em = NOW() WHERE id_campanha = ${c.id_campanha}`);
  const n = await novos(q, 'campanha_aprovada');
  return `${n.length} ${n[0]?.id_usuario === c.id_usuario} ${n[0]?.dados.id_campanha === c.id_campanha}`;
}), '1 true true');
caso('rejeitar avisa o dono com a justificativa e os reenvios (RF-105)', await emTransacao(async (q) => {
  const c = (await q("SELECT id_campanha, id_usuario, titulo FROM campanha WHERE status = 'aguardando_aprovacao' ORDER BY id_campanha LIMIT 1"))[0];
  await q(`INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa)
           VALUES (${c.id_campanha}, ${c.id_usuario}, '${c.titulo.replace(/'/g, "''")}', 1, 'Falta o orçamento detalhado.')`);
  const n = (await novos(q, 'campanha_rejeitada'))[0];
  return `${n.id_usuario === c.id_usuario} ${n.dados.justificativa} ${typeof n.dados.reenvios_restantes}`;
}), 'true Falta o orçamento detalhado. number');
caso('devolução concluída avisa quem apoiou (RF-080 b)', await emTransacao(async (q) => {
  const c = (await q("SELECT id_contribuicao, id_usuario FROM contribuicao WHERE status = 'confirmado' AND id_usuario IS NOT NULL ORDER BY id_contribuicao LIMIT 1"))[0];
  await q(`UPDATE contribuicao SET status = 'a_devolver' WHERE id_contribuicao = ${c.id_contribuicao}`);
  await q(`UPDATE contribuicao SET status = 'devolvido' WHERE id_contribuicao = ${c.id_contribuicao}`);
  const n = await novos(q, 'devolucao_concluida');
  return `${n.length} ${n[0]?.id_usuario === c.id_usuario} ${Number(n[0]?.dados.valor) > 0}`;
}), '1 true true');
caso('devolução de contribuição sem conta não gera e-mail', await emTransacao(async (q) => {
  const c = await um("SELECT id_contribuicao FROM contribuicao WHERE status = 'confirmado' AND id_usuario IS NULL ORDER BY id_contribuicao LIMIT 1");
  if (c === undefined) return 0;
  await q(`UPDATE contribuicao SET status = 'a_devolver' WHERE id_contribuicao = ${c}`);
  await q(`UPDATE contribuicao SET status = 'devolvido' WHERE id_contribuicao = ${c}`);
  return (await novos(q, 'devolucao_concluida')).length;
}), 0);
caso('atualização publicada avisa quem segue a campanha ou o pesquisador, uma vez por pessoa, nunca o dono (RF-053, RF-028)',
  await emTransacao(async (q) => {
    const c = (await q("SELECT id_campanha, id_usuario FROM campanha WHERE status = 'ativo' ORDER BY id_campanha LIMIT 1"))[0];
    const esperado = Number((await q(`SELECT count(*) AS n FROM (SELECT id_usuario FROM seguir_campanha WHERE id_campanha = ${c.id_campanha}
      UNION SELECT id_usuario FROM seguir_pesquisador WHERE id_pesquisador = ${c.id_usuario}) s WHERE s.id_usuario <> ${c.id_usuario}
      AND EXISTS (SELECT 1 FROM usuario u WHERE u.id_usuario = s.id_usuario AND NOT u.deletado)`))[0].n);
    await q(`INSERT INTO atualizacao_campanha (id_campanha, titulo, conteudo) VALUES (${c.id_campanha}, 'Novidade', 'Texto da novidade.')`);
    const n = await novos(q, 'nova_atualizacao');
    return `${n.length === esperado} ${n.every((x) => x.id_usuario !== c.id_usuario)} ${n.every((x) => x.dados.titulo_atualizacao === 'Novidade')}`;
  }), 'true true true');
caso('suspender e reativar o pesquisador avisam (RF-117, RF-119)', await emTransacao(async (q) => {
  const p = await um("SELECT id_usuario FROM perfil_pesquisador WHERE status_pesquisador = 'ativo' ORDER BY id_usuario LIMIT 1");
  await q("SELECT set_config('app.id_usuario_atual', '1', true)");
  await q(`SELECT public.suspender_pesquisador(${p}, NOW() + INTERVAL '10 days', 'Plágio confirmado.')`);
  const s = (await novos(q, 'pesquisador_suspenso'))[0];
  await q(`SELECT public.reativar_pesquisador(${p})`);
  const r = await novos(q, 'pesquisador_reativado');
  return `${s?.id_usuario === p} ${s?.dados.motivo} ${r.length}`;
}), 'true Plágio confirmado. 1');
caso('o seed decidiu duas contestações e avisou as duas', await um("SELECT count(*) FROM notificacao WHERE canal = 'email' AND tipo_evento IN ('contestacao_aceita', 'contestacao_recusada')"), 2);
caso('o seed decidiu os pedidos de encerramento e avisou', await um("SELECT count(*) FROM notificacao WHERE canal = 'email' AND tipo_evento IN ('encerramento_aprovado', 'encerramento_rejeitado')"), 3);
caso('tudo-ou-nada que bateu a meta avisa quem pagou, uma vez por pessoa', await um(`SELECT count(*) = count(DISTINCT (id_usuario, dados->>'id_campanha')) FROM notificacao WHERE canal = 'email' AND tipo_evento = 'campanha_sucesso'`), true);

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
