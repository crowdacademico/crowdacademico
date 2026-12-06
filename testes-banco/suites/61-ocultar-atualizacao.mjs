// Ocultar e excluir atualização (RF-053): o dono oculta e mostra de novo as suas; a moderação exclui qualquer uma, mantendo
// o registro (o dono não desfaz) ou de vez. A coluna ocultada_moderacao diz quem tirou do ar e só a trigger grava nela.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const { id: ATUALIZACAO, dono: DONO } = (await db.query(`SELECT a.id_atualizacao AS id, c.id_usuario AS dono
  FROM atualizacao_campanha a JOIN campanha c USING (id_campanha) WHERE a.titulo = 'Primeiras fotos coletadas'`)).rows[0];
const MODERADOR = 3;
const OUTRA = 13;

// Passos [usuário, sql] como app_nestjs, dentro de BEGIN ... ROLLBACK. Devolve o último resultado: 'OK linhas=N',
// o valor da consulta final (se ela devolver uma coluna) ou 'ERRO <SQLSTATE>'.
async function passos(...lista) {
  await db.exec('BEGIN');
  let r;
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    for (const [u, sql] of lista) {
      await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
      const x = await db.query(sql);
      r = x.rows.length === 1 && x.fields.length === 1 ? String(Object.values(x.rows[0])[0]) : 'OK linhas=' + (x.affectedRows ?? 0);
    }
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 40));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

const ocultar = `UPDATE atualizacao_campanha SET ativo = FALSE WHERE id_atualizacao = ${ATUALIZACAO}`;
// A moderação só exclui com o motivo escrito (90044); o pesquisador vê no Estúdio.
const ocultarModeracao = `UPDATE atualizacao_campanha SET ativo = FALSE, motivo_moderacao = 'Conteúdo fora do tema' WHERE id_atualizacao = ${ATUALIZACAO}`;
const motivo = `SELECT coalesce(motivo_moderacao, '(nulo)') FROM atualizacao_campanha WHERE id_atualizacao = ${ATUALIZACAO}`;
const mostrar = `UPDATE atualizacao_campanha SET ativo = TRUE WHERE id_atualizacao = ${ATUALIZACAO}`;
const quem = `SELECT ocultada_moderacao FROM atualizacao_campanha WHERE id_atualizacao = ${ATUALIZACAO}`;

caso('dono oculta: fica como do dono', await passos([DONO, ocultar], [DONO, quem]), 'false');
caso('dono mostra de novo o que ele ocultou', await passos([DONO, ocultar], [DONO, mostrar]), 'OK linhas=1');
caso('moderação oculta: fica como da moderação', await passos([MODERADOR, ocultarModeracao], [MODERADOR, quem]), 'true');
caso('dono não mostra o que a moderação ocultou', await passos([MODERADOR, ocultarModeracao], [DONO, mostrar]), 'ERRO 92040');
caso('moderação mostra de novo e a marca sai', await passos([MODERADOR, ocultarModeracao], [MODERADOR, mostrar], [MODERADOR, quem]), 'false');
// Excluída pela moderação ou com a campanha encerrada, o conteúdo e os anexos não mudam (91064).
const editarTitulo = `UPDATE atualizacao_campanha SET titulo = 'Novo título' WHERE id_atualizacao = ${ATUALIZACAO}`;
const novoLink = `INSERT INTO link_atualizacao (id_atualizacao, id_tipolink, ordem, url)
  SELECT ${ATUALIZACAO}, id_tipolink, 9, 'https://github.com/outro' FROM tipo_link WHERE codigo = 'GITHUB'`;
// Encerra a campanha da atualização sem passar pelas regras de transição (só para montar o cenário).
const encerrarCampanha = [
  [DONO, 'RESET ROLE'],
  [DONO, 'SET LOCAL session_replication_role = replica'],
  [DONO, `UPDATE campanha SET status = 'encerrado' WHERE id_campanha = (SELECT id_campanha FROM atualizacao_campanha WHERE id_atualizacao = ${ATUALIZACAO})`],
  [DONO, 'SET LOCAL session_replication_role = origin'],
  [DONO, 'SET LOCAL ROLE app_nestjs'],
];
caso('dono não edita o texto de uma excluída pela moderação (91064)', await passos([MODERADOR, ocultarModeracao], [DONO, editarTitulo]), 'ERRO 91064');
caso('dono não põe anexo numa excluída pela moderação (91064)', await passos([MODERADOR, ocultarModeracao], [DONO, novoLink]), 'ERRO 91064');
caso('dono edita o texto com a campanha ativa', await passos([DONO, editarTitulo]), 'OK linhas=1');
caso('dono não edita o texto com a campanha encerrada (91064)', await passos(...encerrarCampanha, [DONO, editarTitulo]), 'ERRO 91064');
caso('dono ainda oculta a atualização de campanha encerrada', await passos(...encerrarCampanha, [DONO, ocultar]), 'OK linhas=1');
caso('ninguém grava a marca direto', await passos([DONO,
  `UPDATE atualizacao_campanha SET ocultada_moderacao = TRUE WHERE id_atualizacao = ${ATUALIZACAO}`], [DONO, quem]), 'false');
caso('moderação não exclui sem motivo', await passos([MODERADOR, ocultar]), 'ERRO 90044');
caso('moderação exclui com motivo e ele fica gravado', await passos([MODERADOR, ocultarModeracao], [MODERADOR, motivo]), 'Conteúdo fora do tema');
caso('mostrar de novo apaga o motivo', await passos([MODERADOR, ocultarModeracao], [MODERADOR, mostrar], [MODERADOR, motivo]), '(nulo)');
caso('dono oculta: nenhum motivo é gravado', await passos([DONO, `UPDATE atualizacao_campanha SET ativo = FALSE, motivo_moderacao = 'x' WHERE id_atualizacao = ${ATUALIZACAO}`], [DONO, motivo]), '(nulo)');
caso('outra pesquisadora não oculta', await passos([OUTRA, ocultar]), 'OK linhas=0');

const apagar = `DELETE FROM atualizacao_campanha WHERE titulo = 'Artigo submetido com o código aberto'`;
const sobrou = `SELECT count(*)::int FROM link_atualizacao`;
caso('moderação apaga de vez e o link vai junto', await passos([MODERADOR, apagar], [MODERADOR, sobrou]), '0');
caso('dono não apaga de vez nem a própria (fica como prova)', await passos([DONO, apagar]), 'OK linhas=0');
const apagarModerada = `DELETE FROM atualizacao_campanha WHERE titulo = 'Fotos de pacientes sem autorização'`;
caso('dono não apaga a que a moderação excluiu', await passos([DONO, apagarModerada]), 'OK linhas=0');
caso('moderação apaga a que ela excluiu', await passos([MODERADOR, apagarModerada]), 'OK linhas=1');
caso('outra pesquisadora não apaga', await passos([OUTRA, apagar]), 'OK linhas=0');

const seed = (await db.query(`SELECT titulo, ativo, ocultada_moderacao FROM atualizacao_campanha
  WHERE titulo IN ('Fotos de pacientes sem autorização', 'Agenda de visitas (versão antiga)') ORDER BY titulo`)).rows;
caso('seed: a do dono oculta e marcada como dele', `${seed[0].ativo}/${seed[0].ocultada_moderacao}`, 'false/false');
caso('seed: a da moderação oculta e marcada', `${seed[1].ativo}/${seed[1].ocultada_moderacao}`, 'false/true');
const link = (await db.query(`SELECT count(*)::int AS n FROM link_atualizacao`)).rows[0].n;
caso('seed: a atualização de código aberto tem o link', link, 1);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
