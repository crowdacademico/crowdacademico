// Módulo 20-solicitacao-encerramento: pedir (campanha ativa, com justificativa, um pendente por vez),
// cancelar (só o dono, só pendente), decidir (só o admin, só pendente, rejeitar com justificativa, aprovar encerra a
// campanha) e encerrar direto. Destino do dinheiro: a moderação devolve tudo; o pedido aprovado pelo admin repassa no
// flexível ou no tudo-ou-nada com a meta, e devolve no tudo-ou-nada sem a meta. O encerramento direto
// (cancelar o projeto) só vale sem contribuição pendente nem confirmada, e o pedido vale em qualquer modelo.
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido).startsWith(String(esperado));
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const ADMIN = 1;
const DONA_10 = 13; // dona da campanha 10 (flexível, ativa, com contribuição confirmada, pedido pendente no seed)
const PESQ_SISTEMA = 7; // dono da campanha 22 (ativa, sem contribuição)
const PENDENTE_10 = "(SELECT id_solicitacao_encerramento FROM solicitacao_encerramento WHERE id_campanha = 10 AND status = 'pendente')";
const pedir = (campanha, texto = 'Motivo do encerramento') => `INSERT INTO solicitacao_encerramento (id_campanha, justificativa_pesquisador) VALUES (${campanha}, '${texto}')`;
const decidir = (id, aprovar, texto) => `SELECT public.decidir_solicitacao_encerramento(${id}, ${aprovar}, ${texto === null ? 'NULL' : `'${texto}'`})`;
const direto = (campanha, texto = 'Sem apoio até agora; vou reformular o projeto.') => `SELECT public.encerrar_campanha_sem_contribuicao(${campanha}, '${texto}')`;
const CANCELA_10 = `UPDATE solicitacao_encerramento SET status = 'cancelado' WHERE id_campanha = 10 AND status = 'pendente'`;
// A campanha 10 é flexível; para as regras do tudo-ou-nada abaixo da meta, vira tudo-ou-nada (FLEX_10 garante o
// contrário quando o caso depende de ser flexível).
const FLEX_10 = replica("UPDATE campanha SET modelo = 'flexivel' WHERE id_campanha = 10");
const AON_10 = replica("UPDATE campanha SET modelo = 'all-or-nothing' WHERE id_campanha = 10");

// Seed
caso('seed: um pedido de cada situação', await um("select string_agg(status::text, ',' order by id_campanha, id_solicitacao_encerramento) from solicitacao_encerramento"), 'cancelado,pendente,aprovado,pendente,rejeitado,pendente,aprovado');
caso('seed: o aprovado deixou a campanha 9 encerrada, na data da decisão', await um("select c.status || ' ' || (c.encerrado_em = s.avaliado_em) from campanha c join solicitacao_encerramento s using (id_campanha) where c.id_campanha = 9"), 'encerrado true');
caso('seed: os scores do seed (pesquisadores 8 a 17)', await um("select string_agg(score_atual::text, ',' order by id_usuario) from perfil_pesquisador where id_usuario between 8 and 17"), '100,73,69,78,51,79,52,46,24,22');

// Pedir
caso('segundo pedido pendente na mesma campanha: 23505', await comoUsuario(db, DONA_10, pedir(10), FLEX_10), 'ERRO 23505');
caso('pedido de tudo-ou-nada abaixo da meta: aceito', await comoUsuario(db, DONA_10, pedir(10), `${AON_10}; ${CANCELA_10}`), 'OK linhas=1');
caso('o dono cancela o pedido pendente', await comoUsuario(db, DONA_10, CANCELA_10), 'OK linhas=1');
caso('depois de cancelar, pode pedir de novo', await comoUsuario(db, DONA_10, pedir(10), `${FLEX_10}; ${CANCELA_10}`), 'OK linhas=1');
caso('pedido sem justificativa: 90028', await comoUsuario(db, DONA_10, pedir(10, ' '), CANCELA_10), 'ERRO 90028');
caso('pedido de campanha encerrada: 91038', await comoUsuario(db, 8, pedir(1)), 'ERRO 91038');
caso('quem não é dono não pede: 42501', await comoUsuario(db, 12, pedir(10), `${FLEX_10}; ${CANCELA_10}`), 'ERRO 42501');
caso(
  'o dono não grava o pedido já aprovado: 42501',
  await comoUsuario(db, DONA_10, "INSERT INTO solicitacao_encerramento (id_campanha, justificativa_pesquisador, status) VALUES (10, 'x', 'aprovado')", CANCELA_10),
  'ERRO 42501',
);
caso('o dono não aprova o próprio pedido: 92002', await comoUsuario(db, DONA_10, `UPDATE solicitacao_encerramento SET status = 'aprovado' WHERE id_solicitacao_encerramento = ${PENDENTE_10}`), 'ERRO 92002');
caso('o admin não aprova por mudança direta: 92033', await comoUsuario(db, ADMIN, `UPDATE solicitacao_encerramento SET status = 'aprovado' WHERE id_solicitacao_encerramento = ${PENDENTE_10}`), 'ERRO 92033');
caso('pedido cancelado não volta: 91041', await comoUsuario(db, ADMIN, "UPDATE solicitacao_encerramento SET status = 'pendente' WHERE id_campanha = 3"), 'ERRO 91041');

// Decidir
caso('rejeitar sem justificativa: 90029', await comoUsuario(db, ADMIN, decidir(PENDENTE_10, false, null)), 'ERRO 90029');
caso('pesquisadora não decide: 92032', await comoUsuario(db, 12, decidir(PENDENTE_10, true, null)), 'ERRO 92032');
caso('decidir pedido já decidido: 91041', await comoUsuario(db, ADMIN, decidir('(SELECT id_solicitacao_encerramento FROM solicitacao_encerramento WHERE id_campanha = 9)', true, null)), 'ERRO 91041');
{
  await db.exec('BEGIN');
  await db.query(`select set_config('app.id_usuario_atual', '${ADMIN}', true)`);
  await db.exec('SET LOCAL ROLE app_nestjs');
  await db.query(decidir(PENDENTE_10.replace("status = 'pendente'", "status = 'pendente'"), false, 'Ainda há pontos de coleta viáveis.'));
  await db.exec('RESET ROLE');
  const r = await um("select status || ' ' || id_admin || ' ' || (avaliado_em is not null) || ' ' || justificativa_admin from solicitacao_encerramento where id_campanha = 10 order by 1 limit 1");
  const c = await um('select status from campanha where id_campanha = 10');
  await db.exec('ROLLBACK');
  caso('rejeitar: grava quem, quando e por quê; a campanha continua ativa', `${r} | ${c}`, 'rejeitado 1 true Ainda há pontos de coleta viáveis. | ativo');
}
{
  await db.exec('BEGIN');
  await db.query(`select set_config('app.id_usuario_atual', '${ADMIN}', true)`);
  await db.exec('SET LOCAL ROLE app_nestjs');
  await db.query(decidir(PENDENTE_10, true, null));
  await db.exec('RESET ROLE');
  const r = await um("select status from solicitacao_encerramento where id_campanha = 10");
  const c = await um("select status || ' ' || (encerrado_em is not null) from campanha where id_campanha = 10");
  await db.exec('ROLLBACK');
  caso('aprovar: o pedido fica aprovado e a campanha encerrada', `${r} | ${c}`, 'aprovado | encerrado true');
}
caso(
  'aprovar com a campanha já fora de ativo: 91042',
  await comoUsuario(db, ADMIN, decidir(PENDENTE_10, true, null), replica("UPDATE campanha SET status = 'nao_atingido' WHERE id_campanha = 10")),
  'ERRO 91042',
);

// Encerrar direto (sem contribuição confirmada)
{
  await db.exec('BEGIN');
  await db.query(`select set_config('app.id_usuario_atual', '${PESQ_SISTEMA}', true)`);
  await db.exec('SET LOCAL ROLE app_nestjs');
  // Se a campanha de teste já tiver um pedido pendente, ele sai antes.
  await db.query("UPDATE solicitacao_encerramento SET status = 'cancelado' WHERE id_campanha = 22 AND status = 'pendente'");
  const ultimoAntes = await um('select coalesce(max(id_solicitacao_encerramento), 0) from solicitacao_encerramento');
  await db.query(pedir(22));
  await db.query(direto(22));
  await db.exec('RESET ROLE');
  const c = await um('select status from campanha where id_campanha = 22');
  const s = await um(`select string_agg(status::text || coalesce(':' || id_admin, ':sem-admin'), ',' order by id_solicitacao_encerramento) from solicitacao_encerramento where id_campanha = 22 and id_solicitacao_encerramento > ${ultimoAntes}`);
  await db.exec('ROLLBACK');
  caso('encerrar direto: campanha encerrada', c, 'encerrado');
  caso('encerrar direto: o pedido pendente é cancelado e fica um aprovado sem admin', s, 'cancelado:sem-admin,aprovado:sem-admin');
}
// Destino do dinheiro. Cada bloco roda numa transação desfeita no fim.
const resumoDinheiro = async (campanha) =>
  um(`select (select string_agg(status::text || coalesce('@r' || id_repasse, ''), ',' order by id_contribuicao) from contribuicao where id_campanha = ${campanha} and status <> 'pendente')
     || ' | repasses ' || (select count(*) from repasse where id_campanha = ${campanha} and status = 'pendente')`);
const comoEm = async (u, preparo, ...comandos) => {
  await db.exec('BEGIN');
  try {
    if (preparo) await db.exec(preparo);
    await db.query(`select set_config('app.id_usuario_atual', '${u}', true)`);
    await db.exec('SET LOCAL ROLE app_nestjs');
    for (const c of comandos) await db.query(c);
    await db.exec('RESET ROLE');
    return await resumoDinheiro(10);
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK');
  }
};
const SO_CONFIRMADAS_10 = replica("UPDATE contribuicao SET status = 'confirmado' WHERE id_campanha = 10 AND status = 'pendente'");
caso('cancelar o projeto com contribuição paga: 91043', await comoEm(DONA_10, SO_CONFIRMADAS_10, direto(10)), 'ERRO 91043');
caso(
  'cancelar o projeto com contribuição só pendente, de boleto: 91043',
  await comoUsuario(db, PESQ_SISTEMA, direto(22), replica("INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (22, 12, 50, 'boleto', 'pendente')")),
  'ERRO 91043',
);
caso(
  'cancelar o projeto com Pix vencido e contribuição já devolvida: aceito (nada em jogo)',
  await comoUsuario(db, PESQ_SISTEMA, direto(22), replica("INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (22, 12, 50, 'pix', 'expirado'), (22, 12, 60, 'pix', 'devolvido')")),
  'OK',
);
caso(
  'encerrar antes do prazo aprovado (flexível): repasse criado com as contribuições pagas',
  await comoEm(ADMIN, `${SO_CONFIRMADAS_10}; ${FLEX_10}`, decidir(PENDENTE_10, true, null)),
  'confirmado@r',
);
caso(
  'encerrar antes do prazo aprovado (flexível): um repasse pendente',
  String(await comoEm(ADMIN, `${SO_CONFIRMADAS_10}; ${FLEX_10}`, decidir(PENDENTE_10, true, null))).endsWith('repasses 1'),
  'true',
);
caso(
  'pedido antigo de tudo-ou-nada abaixo da meta aprovado: devolve (nunca repassa sem a meta)',
  await comoEm(ADMIN, `${SO_CONFIRMADAS_10}; ${AON_10}`, decidir(PENDENTE_10, true, null)),
  'a_devolver',
);
caso(
  'moderação: tudo vai para a devolução',
  await comoEm(ADMIN, SO_CONFIRMADAS_10,
    "SELECT public.encerrar_campanha_por_denuncia((SELECT id_denuncia FROM denuncia WHERE id_campanha_alvo = 10 AND id_usuario = 18), 'Fraude comprovada.')"),
  'a_devolver',
);
// Pix gerado antes do encerramento (vencido para o sistema, mas pago no provedor) chega depois: segue o destino da
// campanha, aqui um tudo-ou-nada sem a meta com o pedido aprovado, que devolve.
const PIX_ATRASADO = replica("INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status, id_transacao_api, provedor, criado_em) VALUES (10, 12, 50, 'pix', 'pendente', 'cob_atrasada', 'fake', NOW() - INTERVAL '30 hours')");
caso(
  'pagamento que chega depois do encerramento sem a meta: devolução automática, sem revisão manual',
  await comoEm(ADMIN, `${SO_CONFIRMADAS_10}; ${AON_10}; ${PIX_ATRASADO}`, decidir(PENDENTE_10, true, null),
    "SELECT public.aplicar_evento_pagamento((SELECT id_evento FROM public.registrar_evento_pagamento('fake', 'evt_atrasado', 'cobranca_confirmada', '{}'::jsonb)), 'fake', 'cob_atrasada', 'confirmado')"),
  'a_devolver,a_devolver,a_devolver,a_devolver',
);
caso('função de destino não é chamável pela API: 42501', await comoUsuario(db, ADMIN, 'SELECT public.destino_dinheiro_campanha(10)'), 'ERRO 42501');
caso('encerrar direto por quem não é dono: 92031', await comoUsuario(db, 12, direto(22)), 'ERRO 92031');
caso('encerrar direto sem justificativa: 90028', await comoUsuario(db, PESQ_SISTEMA, direto(22, ' ')), 'ERRO 90028');
caso(
  'encerrar direto com Pix pendente válido: 91043',
  await comoUsuario(db, PESQ_SISTEMA, direto(22), replica("INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (22, 12, 50, 'pix', 'pendente')")),
  'ERRO 91043',
);
caso('o dono não encerra por mudança direta de status: 92001', await comoUsuario(db, PESQ_SISTEMA, "UPDATE campanha SET status = 'encerrado' WHERE id_campanha = 22"), 'ERRO 92001');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
