// (1) Decidida a contestação, a denúncia não muda mais
// (RF-115, 91056); (2) o pesquisador é avisado da denúncia procedente e da campanha encerrada pela moderação (RF-120);
// (3) o aviso da suspensão lista as campanhas encerradas e rejeitadas (RF-125); (4) quem apoiou é avisado do
// encerramento antecipado aprovado, com o destino do valor (RF-084 d); (5) lembrete a quem segue a campanha e não
// contribuiu, uma vez só (RF-055). Cada caso roda numa transação desfeita no fim, com o admin na sessão.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? { v: null })[0];
const admin = await um(`SELECT id_usuario FROM usuario WHERE email = 'admin@crowdacademico.com.br'`);

// Roda `fn` dentro de BEGIN ... ROLLBACK, com o admin na sessão.
async function numaTransacao(fn) {
  await db.exec('BEGIN');
  await db.query(`SELECT set_config('app.id_usuario_atual', '${admin}', true)`);
  try { return await fn(); } finally { await db.exec('ROLLBACK').catch(() => {}); }
}
const erroDe = async (sql) => { try { await db.exec(sql); return 'OK'; } catch (e) { return 'ERRO ' + e.code; } };
const avisos = (tipo, extra = '') => um(`SELECT count(*)::int FROM notificacao WHERE tipo_evento = '${tipo}' ${extra}`);

// ---------- (1) Trava da contestação decidida ----------
const decidida = await um(`SELECT min(id_denuncia) FROM denuncia WHERE contestacao_status IN ('aceita', 'recusada')`);
caso('o seed tem denúncia com contestação decidida', decidida !== null, true);
caso('contestação decidida: reabrir a denúncia é recusado', await numaTransacao(() =>
  erroDe(`UPDATE denuncia SET status = 'pendente' WHERE id_denuncia = ${decidida}`)), 'ERRO 91056');
// O caso típico: a contestação foi aceita (a denúncia virou improcedente) e quem julgou tenta voltar.
const aceita = await um(`SELECT min(id_denuncia) FROM denuncia WHERE contestacao_status = 'aceita'`);
caso('contestação aceita: voltar a denúncia para procedente é recusado', await numaTransacao(() =>
  erroDe(`UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'outra vez' WHERE id_denuncia = ${aceita}`)), 'ERRO 91056');
caso('contestação decidida: mudar para qualquer outra situação é recusado', await numaTransacao(async () => {
  const atual = await um(`SELECT status FROM denuncia WHERE id_denuncia = ${decidida}`);
  const outra = atual === 'improcedente' ? 'resolvida' : 'improcedente';
  return erroDe(`UPDATE denuncia SET status = '${outra}', justificativa_moderacao = 'outra vez' WHERE id_denuncia = ${decidida}`);
}), 'ERRO 91056');
caso('sem contestação, a moderação continua podendo rever (reabrir)', await numaTransacao(async () => {
  const semContestacao = await um(`SELECT min(id_denuncia) FROM denuncia WHERE status = 'resolvida' AND contestacao_status IS NULL`);
  return erroDe(`UPDATE denuncia SET status = 'pendente' WHERE id_denuncia = ${semContestacao}`);
}), 'OK');

// ---------- (2) Denúncia procedente avisa o pesquisador ----------
const pendente = await um(`SELECT min(id_denuncia) FROM denuncia WHERE status = 'pendente' AND id_campanha_alvo IS NOT NULL`);
await numaTransacao(async () => {
  const dono = await um(`SELECT c.id_usuario FROM denuncia d JOIN campanha c ON c.id_campanha = d.id_campanha_alvo WHERE d.id_denuncia = ${pendente}`);
  const denunciante = await um(`SELECT id_usuario FROM denuncia WHERE id_denuncia = ${pendente}`);
  await db.exec(`UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Fotos sem autorização' WHERE id_denuncia = ${pendente}`);
  caso('procedente: o dono da campanha recebe e-mail e sino', await avisos('denuncia_procedente', `AND id_usuario = ${dono}`), 2);
  const dados = (await db.query(`SELECT dados FROM notificacao WHERE tipo_evento = 'denuncia_procedente' AND canal = 'email' AND id_usuario = ${dono}`)).rows[0].dados;
  caso('procedente: o aviso traz motivo, justificativa e o título da campanha', Boolean(dados.motivo && dados.justificativa === 'Fotos sem autorização' && dados.titulo), true);
  caso('procedente: o aviso não diz quem denunciou', JSON.stringify(dados).includes(`"id_usuario":${denunciante}`) || 'id_usuario' in dados, false);
  caso('procedente: quem denunciou não recebe nada', await avisos('denuncia_procedente', `AND id_usuario = ${denunciante}`), 0);
});
await numaTransacao(async () => {
  const perfil = await um(`SELECT min(id_denuncia) FROM denuncia WHERE status = 'pendente' AND id_pesquisador_alvo IS NOT NULL`);
  if (perfil === null) { console.log('- seed sem denúncia de perfil pendente: caso pulado'); return; }
  const alvo = await um(`SELECT id_pesquisador_alvo FROM denuncia WHERE id_denuncia = ${perfil}`);
  await db.exec(`UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Perfil falso' WHERE id_denuncia = ${perfil}`);
  caso('procedente contra perfil: o pesquisador recebe, sem título de campanha', await um(`SELECT count(*)::int FROM notificacao WHERE tipo_evento = 'denuncia_procedente' AND id_usuario = ${alvo} AND NOT dados ? 'titulo' OR (tipo_evento = 'denuncia_procedente' AND id_usuario = ${alvo} AND dados->>'titulo' IS NULL)`), 2);
});
caso('improcedente não avisa como procedente', await numaTransacao(async () => {
  await db.exec(`UPDATE denuncia SET status = 'improcedente', justificativa_moderacao = 'Não procede' WHERE id_denuncia = ${pendente}`);
  return avisos('denuncia_procedente', `AND dados->>'id_denuncia' = '${pendente}'`);
}), 0);

// ---------- (2b) Campanha encerrada pela moderação avisa o dono ----------
await numaTransacao(async () => {
  const d = (await db.query(`SELECT d.id_denuncia, c.id_campanha, c.id_usuario FROM denuncia d JOIN campanha c ON c.id_campanha = d.id_campanha_alvo
                             WHERE d.status = 'pendente' AND c.status = 'ativo' ORDER BY d.id_denuncia LIMIT 1`)).rows[0];
  if (!d) { console.log('- seed sem denúncia pendente de campanha ativa: caso pulado'); return; }
  await db.query(`SELECT public.encerrar_campanha_por_denuncia(${d.id_denuncia}, 'Campanha fora das regras')`);
  caso('moderação encerrou: o dono recebe e-mail e sino', await avisos('moderacao_encerrou_campanha', `AND id_usuario = ${d.id_usuario} AND dados->>'id_campanha' = '${d.id_campanha}'`), 2);
  caso('moderação encerrou: o dono também recebe o aviso da denúncia procedente', await avisos('denuncia_procedente', `AND id_usuario = ${d.id_usuario}`) > 0, true);
});

// ---------- (3) Suspensão lista as campanhas ----------
await numaTransacao(async () => {
  const p = (await db.query(`SELECT pp.id_usuario FROM perfil_pesquisador pp
                             WHERE pp.status_pesquisador = 'ativo'
                               AND EXISTS (SELECT 1 FROM campanha c WHERE c.id_usuario = pp.id_usuario AND c.status = 'ativo')
                             ORDER BY pp.id_usuario LIMIT 1`)).rows[0];
  const ativas = await um(`SELECT string_agg('"' || titulo || '"', ', ' ORDER BY id_campanha) FROM campanha WHERE id_usuario = ${p.id_usuario} AND status = 'ativo'`);
  // Uma campanha dele aguardando aprovação, para ver a rejeição na lista.
  await db.exec(`SET LOCAL session_replication_role = replica;
                 UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = (SELECT min(id_campanha) FROM campanha WHERE id_usuario = ${p.id_usuario} AND status = 'rascunho');
                 SET LOCAL session_replication_role = origin;`);
  const aguardando = await um(`SELECT string_agg('"' || titulo || '"', ', ' ORDER BY id_campanha) FROM campanha WHERE id_usuario = ${p.id_usuario} AND status = 'aguardando_aprovacao'`);
  await db.query(`SELECT public.suspender_pesquisador(${p.id_usuario}, now() + interval '7 days', 'Teste da suíte 60')`);
  const dados = (await db.query(`SELECT dados FROM notificacao WHERE tipo_evento = 'pesquisador_suspenso' AND canal = 'email' AND id_usuario = ${p.id_usuario} ORDER BY id_notificacao DESC LIMIT 1`)).rows[0].dados;
  caso('suspensão: o aviso lista as campanhas ativas, que a cascata encerra', dados.campanhas_encerradas, ativas);
  caso('suspensão: o aviso lista as que esperavam aprovação, que a cascata rejeita', dados.campanhas_rejeitadas ?? null, aguardando ?? null);
  caso('suspensão: a cascata encerrou exatamente as listadas', await um(`SELECT count(*)::int FROM campanha WHERE id_usuario = ${p.id_usuario} AND status = 'ativo'`), 0);
  caso('suspensão: cada campanha encerrada também avisa o dono (RF-120)', await avisos('moderacao_encerrou_campanha', `AND id_usuario = ${p.id_usuario} AND canal = 'email'`), (ativas.match(/", "/g)?.length ?? 0) + 1);
});
await numaTransacao(async () => {
  const p = (await db.query(`SELECT c.id_usuario, string_agg('"' || c.titulo || '"', ', ' ORDER BY c.id_campanha) AS aguardando
                             FROM campanha c JOIN perfil_pesquisador pp ON pp.id_usuario = c.id_usuario AND pp.status_pesquisador = 'ativo'
                             WHERE c.status = 'aguardando_aprovacao' GROUP BY c.id_usuario ORDER BY c.id_usuario LIMIT 1`)).rows[0];
  await db.query(`SELECT public.suspender_pesquisador(${p.id_usuario}, now() + interval '7 days', 'Teste da suíte 60')`);
  const dados = (await db.query(`SELECT dados FROM notificacao WHERE tipo_evento = 'pesquisador_suspenso' AND canal = 'email' AND id_usuario = ${p.id_usuario} ORDER BY id_notificacao DESC LIMIT 1`)).rows[0].dados;
  caso('suspensão: o aviso lista a campanha que esperava aprovação, rejeitada pela cascata', dados.campanhas_rejeitadas, p.aguardando);
  caso('suspensão: a cascata rejeitou exatamente as listadas', await um(`SELECT count(*)::int FROM campanha WHERE id_usuario = ${p.id_usuario} AND status = 'aguardando_aprovacao'`), 0);
});

// ---------- (4) Encerramento antecipado aprovado avisa quem apoiou ----------
// Aprova o pedido pendente da campanha (o seed já tem alguns) ou cria um.
async function encerrarComPedido(id_campanha) {
  const id = (await um(`SELECT id_solicitacao_encerramento FROM solicitacao_encerramento WHERE id_campanha = ${id_campanha} AND status = 'pendente'`))
    ?? (await um(`INSERT INTO solicitacao_encerramento (id_campanha, justificativa_pesquisador) VALUES (${id_campanha}, 'Quero encerrar') RETURNING id_solicitacao_encerramento`));
  await db.query(`SELECT public.decidir_solicitacao_encerramento(${id}, TRUE, NULL)`);
}
const comApoio = (modelo, metaBatida) => um(`
  SELECT c.id_campanha FROM campanha c
  WHERE c.status = 'ativo' AND c.modelo = '${modelo}' AND (c.valor_bruto_arrecadado >= c.meta_financeira) = ${metaBatida}
    AND EXISTS (SELECT 1 FROM contribuicao ct WHERE ct.id_campanha = c.id_campanha AND ct.id_usuario IS NOT NULL AND ct.status = 'confirmado')
  ORDER BY c.id_campanha LIMIT 1`);
const pessoasQuePagaram = (id) => um(`SELECT count(DISTINCT id_usuario)::int FROM contribuicao WHERE id_campanha = ${id} AND id_usuario IS NOT NULL
                                       AND status IN ('confirmado', 'repassado', 'a_devolver', 'devolvido', 'reembolsado', 'reembolso_manual')`);
for (const [modelo, metaBatida, vai, nome] of [['flexivel', false, 'true', 'flexível'], ['all-or-nothing', false, 'false', 'tudo-ou-nada sem a meta']]) {
  await numaTransacao(async () => {
    if (modelo === 'all-or-nothing' && (await comApoio(modelo, metaBatida)) === null) {
      // O seed só tem tudo-ou-nada com apoio pago que já bateu a meta: a meta sobe só neste teste (sem passar pelo
      // congelamento da aprovação), e o destino do valor passa a ser a devolução.
      await db.exec(`SET LOCAL session_replication_role = replica;
                     UPDATE campanha SET meta_financeira = valor_bruto_arrecadado * 10 WHERE id_campanha = (
                       SELECT min(c.id_campanha) FROM campanha c WHERE c.status = 'ativo' AND c.modelo = 'all-or-nothing'
                         AND EXISTS (SELECT 1 FROM contribuicao ct WHERE ct.id_campanha = c.id_campanha AND ct.id_usuario IS NOT NULL AND ct.status = 'confirmado'));
                     SET LOCAL session_replication_role = origin;`);
    }
    const id = await comApoio(modelo, metaBatida);
    if (id === null) { console.log(`- seed sem campanha ${nome} ativa com apoio: caso pulado`); return; }
    const esperado = await pessoasQuePagaram(id);
    await encerrarComPedido(id);
    caso(`encerramento aprovado (${nome}): cada pessoa que pagou recebe o e-mail`, await avisos('campanha_encerrada_antes', `AND canal = 'email' AND dados->>'id_campanha' = '${id}'`), esperado);
    caso(`encerramento aprovado (${nome}): o aviso diz o destino do valor`, await um(`SELECT string_agg(DISTINCT dados->>'vai_para_pesquisador', ',') FROM notificacao WHERE tipo_evento = 'campanha_encerrada_antes' AND dados->>'id_campanha' = '${id}'`), vai);
  });
}

// ---------- (5) Lembrete a quem segue ----------
await numaTransacao(async () => {
  const c = (await db.query(`SELECT c.id_campanha, c.id_usuario FROM campanha c WHERE c.status = 'ativo'
                             AND EXISTS (SELECT 1 FROM seguir_campanha s WHERE s.id_campanha = c.id_campanha AND s.id_usuario <> c.id_usuario)
                             ORDER BY c.id_campanha LIMIT 1`)).rows[0];
  await db.exec(`SET LOCAL session_replication_role = replica;
                 UPDATE campanha SET data_fim = now() + interval '24 hours' WHERE id_campanha = ${c.id_campanha};
                 INSERT INTO seguir_campanha (id_usuario, id_campanha) SELECT ${admin}, ${c.id_campanha}
                 WHERE NOT EXISTS (SELECT 1 FROM seguir_campanha WHERE id_usuario = ${admin} AND id_campanha = ${c.id_campanha});
                 SET LOCAL session_replication_role = origin;`);
  const esperado = await um(`SELECT count(*)::int FROM seguir_campanha s WHERE s.id_campanha = ${c.id_campanha} AND s.id_usuario <> ${c.id_usuario}
                              AND NOT EXISTS (SELECT 1 FROM contribuicao ct WHERE ct.id_campanha = s.id_campanha AND ct.id_usuario = s.id_usuario
                                              AND ct.status IN ('pendente', 'confirmado', 'repassado'))`);
  caso('lembrete: há quem siga sem ter contribuído (o caso testa algo)', esperado >= 1, true);
  caso('lembrete: quem segue e não contribuiu é avisado', await um('SELECT public.enviar_lembretes_fim_campanha()'), esperado);
  caso('lembrete: o admin, que segue e não contribuiu, recebeu', await avisos('lembrete_fim_campanha', `AND id_usuario = ${admin} AND canal = 'email'`), 1);
  caso('lembrete: rodar de novo não repete', await um('SELECT public.enviar_lembretes_fim_campanha()'), 0);
  caso('lembrete: o dono nunca recebe', await avisos('lembrete_fim_campanha', `AND id_usuario = ${c.id_usuario}`), 0);
  caso('lembrete: o aviso leva a data do fim', await um(`SELECT bool_and(dados ? 'data_fim') FROM notificacao WHERE tipo_evento = 'lembrete_fim_campanha'`), true);
});
caso('lembrete: campanha longe do fim não avisa', await numaTransacao(() => um('SELECT public.enviar_lembretes_fim_campanha()')), 0);
caso('lembrete: com o parâmetro em 0, ninguém é avisado', await numaTransacao(async () => {
  await db.exec(`UPDATE configuracoes SET valor = '0' WHERE chave = 'lembrete_fim_campanha_horas' AND id_usuario IS NULL;
                 SET LOCAL session_replication_role = replica;
                 UPDATE campanha SET data_fim = now() + interval '1 hour' WHERE status = 'ativo' AND data_inicio < now();
                 SET LOCAL session_replication_role = origin;`);
  return um('SELECT public.enviar_lembretes_fim_campanha()');
}), 0);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
