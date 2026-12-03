// Função de cada papel de gestão: o curador aprova e rejeita campanhas e não publica o Termo de Uso; o
// revisor vê tudo do funcionamento, sem dados pessoais e sem alterar nada; quem julgou uma denúncia não decide a
// contestação contra a própria decisão (92036).
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

const ADMIN = 1;
const MODERADOR = 3;
const REVISOR = 4;
const CURADOR = 6;
// O seed tem um moderador só: o "outro moderador" é o Revisor Sistema, que ganha o papel dentro do teste.
const OUTRO_MODERADOR = REVISOR;
const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido).startsWith(String(esperado));
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const tem = (u, p) =>
  um(`select exists (select 1 from usuario_papel up join papel_permissao pp on pp.id_papel = up.id_papel
      join permissao pm on pm.id_permissao = pp.id_permissao where up.id_usuario = ${u} and pm.nome = '${p}')`);
// Do PAPEL (não da pessoa): toda conta também tem o papel usuario, que em desenvolvimento lê tudo.
const papelTem = (papel, p) =>
  um(`select exists (select 1 from papel_permissao pp join papel pa on pa.id_papel = pp.id_papel
      join permissao pm on pm.id_permissao = pp.id_permissao where pa.nome = '${papel}' and pm.nome = '${p}')`);
const enxerga = (tabela) => `SELECT 1 / (SELECT count(*) FROM ${tabela})::int`;

// Curador
// O seed não tem campanha esperando aprovação: uma campanha ativa (completa) volta para a fila, com datas em dia.
const AGUARDANDO = await um("SELECT min(id_campanha) FROM campanha WHERE status = 'ativo'");
// Troca o orçamento e o cronograma do seed por um mínimo com as datas novas: 1 item com o valor da meta e 3 marcos.
const DATAS_EM_DIA = replica(`
  UPDATE campanha SET status = 'aguardando_aprovacao', aprovado_em = NULL, data_inicio = NOW() + INTERVAL '1 day',
    data_fim = NOW() + INTERVAL '31 days' WHERE id_campanha = ${AGUARDANDO};
  DELETE FROM orcamento_campanha WHERE id_campanha = ${AGUARDANDO};
  DELETE FROM marco_cronograma WHERE id_campanha = ${AGUARDANDO};
  INSERT INTO orcamento_campanha (id_campanha, categoria, valor) SELECT id_campanha, 'Material', meta_financeira FROM campanha WHERE id_campanha = ${AGUARDANDO};
  INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista)
    SELECT ${AGUARDANDO}, 'Marco ' || n, NOW() + (n * INTERVAL '7 days') FROM generate_series(1, 3) n`);
const aprovar = (u) => `UPDATE campanha SET status = 'ativo', aprovado_em = NOW(), id_admin = ${u} WHERE id_campanha = ${AGUARDANDO}`;
// Rejeitar exige o registro no histórico na mesma transação (91028), como o Nest faz.
const rejeitar = `WITH historico AS (
    INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa)
    SELECT id_campanha, id_usuario, titulo, ${CURADOR}, 'Falta detalhar o método.' FROM campanha WHERE id_campanha = ${AGUARDANDO}
    RETURNING 1)
  UPDATE campanha SET status = 'rejeitado' WHERE id_campanha = ${AGUARDANDO}`;
caso('existe campanha ativa para virar fila', AGUARDANDO !== null, true);
caso('curador vê a fila de aprovação (campanha aguardando)', await comoUsuario(db, CURADOR, `SELECT 1 / (SELECT count(*) FROM campanha WHERE id_campanha = ${AGUARDANDO})::int`, DATAS_EM_DIA), 'OK');
caso('curador aprova campanha', await comoUsuario(db, CURADOR, aprovar(CURADOR), DATAS_EM_DIA), 'OK linhas=1');
caso('curador rejeita campanha', await comoUsuario(db, CURADOR, rejeitar, DATAS_EM_DIA), 'OK linhas=1');
caso('admin continua aprovando', await comoUsuario(db, ADMIN, aprovar(ADMIN), DATAS_EM_DIA), 'OK linhas=1');
caso('curador não tem mais a permissão do Termo de Uso', await tem(CURADOR, 'termos_uso_gerenciar'), false);
caso('curador continua com os catálogos', await tem(CURADOR, 'area_conhecimento_gerenciar'), true);

// Revisor
caso('revisor vê o log', await comoUsuario(db, REVISOR, enxerga('log_auditoria')), 'OK');
caso('revisor vê a auditoria financeira', await comoUsuario(db, REVISOR, enxerga('auditoria_financeira')), 'OK');
caso('revisor vê a pontuação', await comoUsuario(db, REVISOR, enxerga('score_config')), 'OK');
caso('revisor não tem leitura de dados pessoais de conta', await papelTem('revisor', 'usuario_visualizar_sensivel'), false);
caso('revisor não tem leitura de dados pessoais do pesquisador', await papelTem('revisor', 'perfil_pesquisador_visualizar_sensivel'), false);
caso('revisor não tem leitura de quem doou', await papelTem('revisor', 'contribuicao_visualizar_sensivel'), false);
caso('revisor não aprova campanha', await comoUsuario(db, REVISOR, aprovar(REVISOR), DATAS_EM_DIA), 'OK linhas=0');
caso('revisor não muda pesos da pontuação', await comoUsuario(db, REVISOR, 'UPDATE score_config SET peso = peso'), 'OK linhas=0');
const permissoesDeAlterar = await um(`select count(*) from papel_permissao pp join papel p on p.id_papel = pp.id_papel
  join permissao pm on pm.id_permissao = pp.id_permissao
  where p.nome = 'revisor' and pm.nome not like '%visualizar%'`);
caso('revisor não tem nenhuma permissão de alterar', permissoesDeAlterar, 0);

// Quem julgou a denúncia não decide a contestação
const PENDENTE = await um("SELECT min(id_denuncia) FROM denuncia WHERE status = 'pendente' AND id_pesquisador_alvo IS NOT NULL");
const ALVO = await um(`SELECT id_pesquisador_alvo FROM denuncia WHERE id_denuncia = ${PENDENTE}`);
const julgar = `UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Confirmado.' WHERE id_denuncia = ${PENDENTE}`;
const fluxo = async (quemDecide) => {
  await db.exec('BEGIN');
  try {
    if (quemDecide === OUTRO_MODERADOR) {
      await db.exec(`INSERT INTO usuario_papel (id_usuario, id_papel) SELECT ${OUTRO_MODERADOR}, id_papel FROM papel WHERE codigo = 'moderador'`);
    }
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${MODERADOR}',true)`);
    await db.query(julgar);
    const julgador = await um(`SELECT id_julgador FROM denuncia WHERE id_denuncia = ${PENDENTE}`);
    await db.query(`select set_config('app.id_usuario_atual','${ALVO}',true)`);
    await db.query(`SELECT public.contestar_denuncia(${PENDENTE}, 'A penalidade é injusta.')`);
    await db.query(`select set_config('app.id_usuario_atual','${quemDecide}',true)`);
    let decisao;
    try {
      await db.query(`SELECT public.decidir_contestacao(${PENDENTE}, true, 'Revisto.')`);
      decisao = 'OK';
    } catch (e) {
      decisao = 'ERRO ' + e.code;
    }
    const depois = await um(`SELECT id_julgador FROM denuncia WHERE id_denuncia = ${PENDENTE}`).catch(() => 'aborted');
    return { julgador, decisao, depois };
  } finally {
    await db.exec('ROLLBACK');
  }
};
const mesmo = await fluxo(MODERADOR);
caso('julgar grava quem julgou', mesmo.julgador, MODERADOR);
caso('quem julgou não decide a contestação: 92036', mesmo.decisao, 'ERRO 92036');
const outro = await fluxo(OUTRO_MODERADOR);
caso('outro moderador decide a contestação', outro.decisao, 'OK');
caso('decidir a contestação não troca quem julgou', outro.depois, MODERADOR);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
