// Casos-limite: último admin, suspensão (própria conta, data no passado, motivo do papel), exclusão de conta com campanhas,
// comentário vazio ou em campanha não publicada, link acadêmico de conta comum e e-mail com maiúsculas.
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const ADMIN = 1;
const ADMIN2 = 2;
// Pesquisadora 15. No seed ela tem a campanha 25 no ar (nenhum pesquisador do seed está mais sem
// campanha ativa ou na fila), e a exclusão de conta com campanha ativa é barrada (91031). Os casos de exclusão que
// precisam da conta livre encerram as ativas dela no preparo (`tiraAtivas`), dentro da transação desfeita no fim.
const PESQUISADOR = 15;
const tiraAtivas = replica(`UPDATE campanha SET status = 'encerrado', encerrado_em = now() WHERE id_usuario = ${PESQUISADOR} AND status = 'ativo'`);
const COMUM = 23;
const AMANHA = "now() + interval '1 day'";
const ONTEM = "now() - interval '1 day'";
const tiraAdmin2 = replica(`DELETE FROM usuario_papel WHERE id_usuario = ${ADMIN2} AND id_papel = 1`);

// Roda `passos` como app_nestjs com `u` logado, dentro de BEGIN ... ROLLBACK, e devolve o que `ler` disser.
async function cenario(u, preparo, passos, ler) {
  await db.exec('BEGIN');
  let r;
  try {
    if (preparo) await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    for (const p of passos) await db.query(p);
    await db.exec('SET CONSTRAINTS ALL IMMEDIATE');
    await db.exec('RESET ROLE');
    r = await ler();
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

// 1. Último admin
caso('com 2 admins, admin 1 tira o papel admin do admin 2',
  await comoUsuario(db, ADMIN, `DELETE FROM usuario_papel WHERE id_usuario = ${ADMIN2} AND id_papel = 1`), 'OK linhas=1');
caso('último admin tira o próprio papel admin',
  await comoUsuario(db, ADMIN, `DELETE FROM usuario_papel WHERE id_usuario = ${ADMIN} AND id_papel = 1`, tiraAdmin2), 'ERRO 91030');
caso('último admin suspende o próprio papel admin',
  await comoUsuario(db, ADMIN, `SELECT public.suspender_papel_usuario(${ADMIN}, 1, ${AMANHA}, 'teste')`, tiraAdmin2), 'ERRO 91030');
caso('último admin exclui a própria conta',
  await comoUsuario(db, ADMIN, `SELECT public.excluir_conta_usuario(${ADMIN})`, tiraAdmin2), 'ERRO 91030');
caso('com 2 admins, um exclui a própria conta',
  await comoUsuario(db, ADMIN2, `SELECT public.excluir_conta_usuario(${ADMIN2})`), 'OK linhas=0');
const MODERADOR = 3;
caso('quem tem usuario_suspender suspende o último admin',
  await comoUsuario(db, MODERADOR, `SELECT public.suspender_usuario(${ADMIN}, ${AMANHA}, 'teste')`,
    tiraAdmin2 + replica(`INSERT INTO papel_permissao (id_papel, id_permissao) SELECT 2, id_permissao FROM permissao WHERE nome = 'usuario_suspender'`)),
  'ERRO 91030');

// 2. Suspensão
caso('admin suspende a própria conta', await comoUsuario(db, ADMIN, `SELECT public.suspender_usuario(${ADMIN}, ${AMANHA}, 'teste')`), 'ERRO 92027');
caso('suspensão de conta com data no passado', await comoUsuario(db, ADMIN, `SELECT public.suspender_usuario(${COMUM}, ${ONTEM}, 'teste')`), 'ERRO 90023');
caso('suspensão de pesquisador com data no passado', await comoUsuario(db, ADMIN, `SELECT public.suspender_pesquisador(${PESQUISADOR}, ${ONTEM}, 'teste')`), 'ERRO 90023');
caso('suspensão de papel sem motivo', await comoUsuario(db, ADMIN, `SELECT public.suspender_papel_usuario(${COMUM}, 7, ${AMANHA}, '  ')`), 'ERRO 90020');
caso('suspensão de papel com data no passado', await comoUsuario(db, ADMIN, `SELECT public.suspender_papel_usuario(${COMUM}, 7, ${ONTEM}, 'teste')`), 'ERRO 90023');
caso('suspensão de papel grava motivo e quem suspendeu',
  await cenario(ADMIN, '', [`SELECT public.suspender_papel_usuario(${COMUM}, 7, ${AMANHA}, 'motivo de teste')`],
    async () => { const l = (await db.query(`SELECT motivo_suspensao, suspenso_por FROM usuario_papel WHERE id_usuario = ${COMUM} AND id_papel = 7`)).rows[0]; return `${l.motivo_suspensao}/${l.suspenso_por}`; }),
  `motivo de teste/${ADMIN}`);
caso('revogar a suspensão de papel limpa o motivo',
  await cenario(ADMIN, '', [`SELECT public.suspender_papel_usuario(${COMUM}, 7, ${AMANHA}, 'x')`, `SELECT public.revogar_suspensao_papel_usuario(${COMUM}, 7)`],
    async () => { const l = (await db.query(`SELECT suspenso_ate, motivo_suspensao, suspenso_por FROM usuario_papel WHERE id_usuario = ${COMUM} AND id_papel = 7`)).rows[0]; return `${l.suspenso_ate}/${l.motivo_suspensao}/${l.suspenso_por}`; }),
  'null/null/null');

// 3. Exclusão da própria conta com campanhas (RF-016)
const campanhas = (status) => `INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira, status)
  SELECT ${PESQUISADOR}, (SELECT min(id_area_conhecimento) FROM area_conhecimento WHERE id_pai IS NOT NULL), 'Teste ' || s, 1000, s::status_campanha
  FROM unnest(ARRAY[${status.map((s) => `'${s}'`).join(',')}]) s`;
caso('excluir a conta com campanha ativa',
  await comoUsuario(db, PESQUISADOR, `SELECT public.excluir_conta_usuario(${PESQUISADOR})`, replica(campanhas(['ativo']))), 'ERRO 91031');
const preparoExclusao = tiraAtivas + replica(`${campanhas(['rascunho', 'aguardando_aprovacao'])};
  INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira, status)
  SELECT ${PESQUISADOR}, (SELECT min(id_area_conhecimento) FROM area_conhecimento WHERE id_pai IS NOT NULL), 'Teste reenvio', 1000, 'aguardando_aprovacao';
  INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa, rejeitado_em)
  SELECT id_campanha, ${PESQUISADOR}, titulo, ${ADMIN}, 'primeira rejeição', now() - interval '2 days' FROM campanha WHERE titulo = 'Teste reenvio'`);
// RF-016 do TCC final (carência): na solicitação, a aguardando nunca avaliada some e o reenvio volta a
// rejeitada; o rascunho fica até o fim da carência (finalizar_exclusoes_vencidas, 03).
caso('excluir a conta: aguardando nunca avaliada some, reenvio volta a rejeitada, rascunho fica até o fim da carência',
  await cenario(PESQUISADOR, preparoExclusao, [`SELECT public.excluir_conta_usuario(${PESQUISADOR})`], async () => {
    const r = (await db.query(`SELECT titulo, status FROM campanha WHERE titulo LIKE 'Teste %' ORDER BY titulo`)).rows;
    const h = (await db.query(`SELECT count(*)::INT n FROM historico_rejeicao WHERE titulo_campanha = 'Teste reenvio'`)).rows[0].n;
    return r.map((x) => `${x.titulo}:${x.status}`).join(',') + ` historico=${h}`;
  }),
  'Teste rascunho:rascunho,Teste reenvio:rejeitado historico=2');
caso('as outras campanhas da conta excluída ficam como estavam',
  await cenario(PESQUISADOR, tiraAtivas, [`SELECT public.excluir_conta_usuario(${PESQUISADOR})`], async () =>
    (await db.query(`SELECT string_agg(status::TEXT, ',' ORDER BY id_campanha) s FROM campanha WHERE id_usuario = ${PESQUISADOR}`)).rows[0].s),
  // O esperado é o seed com as ativas já encerradas pelo preparo.
  (await db.query(`SELECT string_agg(CASE WHEN status = 'ativo' THEN 'encerrado' ELSE status::TEXT END, ',' ORDER BY id_campanha) s FROM campanha WHERE id_usuario = ${PESQUISADOR}`)).rows[0].s);
caso('dono não excluído não volta a própria campanha de aguardando para rejeitada',
  await comoUsuario(db, PESQUISADOR, `UPDATE campanha SET status = 'rejeitado' WHERE titulo = 'Teste aguardando_aprovacao'`,
    replica(campanhas(['aguardando_aprovacao']))), 'ERRO 92001');

// 4. Comentário
// Comenta em campanhas dos outros: a 10 está no ar e a 13 é rascunho.
const PESQ_COMENTA = 12;
caso('comentário só com espaços',
  await comoUsuario(db, PESQ_COMENTA, `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (10, ${PESQ_COMENTA}, '   ')`,
    replica("UPDATE campanha SET status = 'ativo' WHERE id_campanha = 10")), 'ERRO 23514');
caso('comentário em campanha rascunho',
  await comoUsuario(db, PESQ_COMENTA, `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (13, ${PESQ_COMENTA}, 'oi')`), 'ERRO 91020');
caso('comentário em campanha aguardando aprovação',
  await comoUsuario(db, PESQ_COMENTA, `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (13, ${PESQ_COMENTA}, 'oi')`,
    replica("UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = 13")), 'ERRO 91020');
caso('comentário normal em campanha ativa',
  await comoUsuario(db, PESQ_COMENTA, `INSERT INTO comentario (id_campanha, id_pesquisador, conteudo) VALUES (10, ${PESQ_COMENTA}, 'Boa proposta')`,
    replica("UPDATE campanha SET status = 'ativo' WHERE id_campanha = 10")), 'OK linhas=1');

// 5. Link acadêmico
caso('conta comum cadastra link acadêmico',
  await comoUsuario(db, COMUM, `INSERT INTO link_academico (id_usuario, id_tipolink, url, ordem) VALUES (${COMUM}, 1, 'http://lattes.cnpq.br/123', 1)`), 'ERRO 92026');
caso('pesquisador cadastra link acadêmico',
  await comoUsuario(db, PESQUISADOR, `INSERT INTO link_academico (id_usuario, id_tipolink, url, ordem) VALUES (${PESQUISADOR}, 2, 'https://orcid.org/0000-0001-2345-6789', 5)`), 'OK linhas=1');

// 6. E-mail
caso('e-mail gravado em minúsculas e sem espaço',
  await cenario(ADMIN, '', [`INSERT INTO usuario (nome, email, senha_hash) VALUES ('Teste', '  Nova.Conta@Teste.COM ', 'x')`],
    async () => (await db.query(`SELECT email FROM usuario WHERE nome = 'Teste'`)).rows[0].email),
  'nova.conta@teste.com');
caso('mesmo e-mail com maiúsculas não cria outra conta',
  await comoUsuario(db, null, `INSERT INTO usuario (nome, email, senha_hash) VALUES ('Dup', 'ANA.SANTOS@USP.BR', 'x')`), 'ERRO 23505');

// 7. Sessões encerradas ao suspender e ao excluir
const sessaoAberta = (u) => `INSERT INTO sessao (id_usuario, refresh_token_hash, expira_em, origem) VALUES (${u}, 'x', now() + interval '30 days', 'login')`;
const abertas = async (u) => (await db.query(`SELECT count(*)::INT n FROM sessao WHERE id_usuario = ${u} AND revogado_em IS NULL`)).rows[0].n;
caso('suspender a conta encerra as sessões abertas dela',
  await cenario(ADMIN, sessaoAberta(COMUM), [`SELECT public.suspender_usuario(${COMUM}, ${AMANHA}, 'teste')`], async () => `abertas=${await abertas(COMUM)}`),
  'abertas=0');
caso('excluir a conta encerra as sessões abertas dela',
  await cenario(COMUM, sessaoAberta(COMUM), [`SELECT public.excluir_conta_usuario(${COMUM})`], async () => `abertas=${await abertas(COMUM)}`),
  'abertas=0');

// 8. Domínio e formato do link (RF-022)
const link = (u, tipo, url) => `INSERT INTO link_academico (id_usuario, id_tipolink, url, ordem) SELECT ${u}, id_tipolink, '${url}', 7 FROM tipo_link WHERE codigo = '${tipo}'`;
caso('link Lattes de outro domínio', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'LATTES', 'https://golpe.example.com/perfil')), 'ERRO 90024');
caso('link Lattes com domínio parecido (lattes.cnpq.br.golpe.com)', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'LATTES', 'http://lattes.cnpq.br.golpe.com/123')), 'ERRO 90024');
caso('link Lattes no domínio certo e formato errado', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'LATTES', 'http://lattes.cnpq.br/abc')), 'ERRO 90025');
caso('link Lattes certo', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'LATTES', 'http://lattes.cnpq.br/5555666677778888')), 'OK linhas=1');
caso('link com www. antes do domínio (subdomínio vale)', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'GITHUB', 'https://www.github.com/pesquisador-teste')), 'OK linhas=1');
caso('GitHub: link de um projeto (repositório) vale', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'GITHUB', 'https://github.com/crowdacademico/Projeto-de-Interface')), 'OK linhas=1');
caso('GitHub: gist vale', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'GITHUB', 'https://gist.github.com/crowdacademico/abc123')), 'OK linhas=1');
caso('GitHub: só o domínio, sem nome, não vale', await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'GITHUB', 'https://github.com/')), 'ERRO 90025');
caso('tipo sem domínios cadastrados não confere domínio',
  await comoUsuario(db, PESQUISADOR, link(PESQUISADOR, 'LATTES', 'https://qualquer.org/x'),
    replica("UPDATE tipo_link SET dominio = '{}', regex = NULL WHERE codigo = 'LATTES'")), 'OK linhas=1');

// 9. Versão do Termo já aceita (RF-091)
const [{ vigente }] = (await db.query("SELECT id_termo AS vigente FROM termos_de_uso WHERE tipo = 'cadastro' AND ativo")).rows;
caso('excluir versão já aceita', await comoUsuario(db, ADMIN, `DELETE FROM termos_de_uso WHERE id_termo = 1`), 'ERRO 91032');
caso('alterar o texto de versão já aceita', await comoUsuario(db, ADMIN, `UPDATE termos_de_uso SET conteudo = 'mudei' WHERE id_termo = 1`), 'ERRO 91033');
caso('tornar vigente/não vigente continua permitido', await comoUsuario(db, ADMIN, `UPDATE termos_de_uso SET ativo = ativo WHERE id_termo = 1`), 'OK linhas=1');
caso('versão nunca aceita pode ser corrigida e excluída',
  await cenario(ADMIN, "INSERT INTO termos_de_uso (tipo, versao, conteudo, ativo) VALUES ('cadastro', 'v-nunca', 'rascunho', FALSE)",
    ["UPDATE termos_de_uso SET conteudo = 'corrigido' WHERE versao = 'v-nunca'", "DELETE FROM termos_de_uso WHERE versao = 'v-nunca'"],
    async () => `sobrou=${(await db.query("SELECT count(*)::INT n FROM termos_de_uso WHERE versao = 'v-nunca'")).rows[0].n}`),
  'sobrou=0');
caso('mesmo com a trigger desligada, o aceite não some junto: a FK barra',
  await comoUsuario(db, null, 'SELECT 1',
    'ALTER TABLE termos_de_uso DISABLE TRIGGER trg_termos_de_uso_protege_aceito; DELETE FROM termos_de_uso WHERE id_termo = 1'),
  'ERRO 23503');

// 10. Aceite pendente (RF-015)
const pendente = async (u) => (await db.query(`SELECT public.fn_termo_uso_pendente(${u}) AS p`)).rows[0].p;
caso('conta em dia com o Termo vigente não tem pendência', String(await pendente(ADMIN)), 'null');
caso('conta 24 (seed) tem a versão vigente pendente', String(await pendente(24)), String(vigente));
caso('versão nova vigente deixa pendente quem aceitou a antiga',
  await cenario(ADMIN, `UPDATE termos_de_uso SET ativo = FALSE WHERE tipo = 'cadastro';
    INSERT INTO termos_de_uso (tipo, versao, conteudo, ativo) VALUES ('cadastro', 'v-nova', 'texto novo', TRUE)`, [],
    async () => String((await db.query(`SELECT public.fn_termo_uso_pendente(${ADMIN}) = (SELECT id_termo FROM termos_de_uso WHERE versao = 'v-nova') AS igual`)).rows[0].igual)),
  'true');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
