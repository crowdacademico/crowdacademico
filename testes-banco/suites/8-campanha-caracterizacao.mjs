// CARACTERIZAÇÃO da tabela campanha: o resultado (ok ou ERRCODE) de cada estado x usuário x operação, comparado
// com snapshots/. Diferença é regressão, a menos que a regra tenha mudado de propósito.
//
//   npm test                                     compara com o snapshot
//   node 8-campanha-caracterizacao.mjs --gravar  regrava (só depois de revisar cada diferença)
//
// Casos "ordem|...": duas regras violadas ao mesmo tempo. A mensagem é a da primeira trigger em ordem alfabética
// (é assim que o Postgres dispara as BEFORE), então renomear uma trigger pode mudar esses casos.
import { comoUsuario, compararOuGravar, montarBancoDeProducao as montarBanco, replica, resumo } from '../comum.mjs';

const db = await montarBanco();

const COMPLETA = replica(`
  UPDATE campanha SET data_inicio = now() + interval '2 days', data_fim = now() + interval '32 days' WHERE id_campanha = 13;
  INSERT INTO orcamento_campanha (id_campanha, categoria, valor) VALUES (13, 'Material', 15000);
  INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista) VALUES
    (13, 'M1', now() + interval '5 days'), (13, 'M2', now() + interval '10 days'), (13, 'M3', now() + interval '20 days')`);
// No seed, a dona da 13 (14) tem 2 campanhas ativas, e o limite de simultâneas (91018) passaria na frente das
// regras que esta fotografia mede. O LIMPA encerra as outras dela.
const LIMPA = replica(`DELETE FROM denuncia WHERE id_campanha_alvo = 13; DELETE FROM solicitacao_encerramento WHERE id_campanha = 13;
  UPDATE campanha SET status = 'encerrado', encerrado_em = now() WHERE id_usuario = 14 AND id_campanha <> 13 AND status IN ('ativo', 'aguardando_aprovacao')`);
const rejeicoes = (n) => replica(`
  DELETE FROM historico_rejeicao WHERE id_campanha = 13;
  INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa, rejeitado_em)
  SELECT 13, 14, 't', 1, 'j', now() - interval '1 day' - (interval '1 hour' * g) FROM generate_series(0, ${n - 1}) g;
  UPDATE campanha SET status = 'rejeitado' WHERE id_campanha = 13`);

const ESTADOS = {
  rascunho_incompleto: LIMPA,
  rascunho_completo: LIMPA + COMPLETA,
  aguardando: LIMPA + COMPLETA + replica(`UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = 13`),
  ativo: LIMPA + COMPLETA + replica(`UPDATE campanha SET status = 'ativo', aprovado_em = now() - interval '1 day', id_admin = 1, data_inicio = now() - interval '1 day', data_fim = now() + interval '30 days' WHERE id_campanha = 13`),
  rejeitado_1: LIMPA + COMPLETA + rejeicoes(1),
  rejeitado_esgotado: LIMPA + COMPLETA + rejeicoes(4),
  sucesso: LIMPA + COMPLETA + replica(`UPDATE campanha SET status = 'sucesso', aprovado_em = now() - interval '40 days', id_admin = 1, data_inicio = now() - interval '35 days', data_fim = now() - interval '2 days', valor_bruto_arrecadado = meta_financeira, encerrado_em = now() - interval '2 days' WHERE id_campanha = 13`),
};

const STATUS = ['rascunho', 'aguardando_aprovacao', 'ativo', 'rejeitado', 'sucesso', 'nao_atingido', 'encerrado', 'encerrado_moderacao'];
const OPERACOES = {
  titulo: `UPDATE campanha SET titulo = 'titulo alterado' WHERE id_campanha = 13`,
  meta: `UPDATE campanha SET meta_financeira = meta_financeira + 1000 WHERE id_campanha = 13`,
  data_fim: `UPDATE campanha SET data_fim = COALESCE(data_fim, now()) + interval '1 day' WHERE id_campanha = 13`,
  video: `UPDATE campanha SET video_apresentacao_url = 'https://exemplo.org/v' WHERE id_campanha = 13`,
  descricao: `UPDATE campanha SET descricao = 'descricao nova' WHERE id_campanha = 13`,
  apagar: `DELETE FROM campanha WHERE id_campanha = 13`,
  ...Object.fromEntries(STATUS.map((st) => [
    'para_' + st,
    st === 'ativo'
      ? `UPDATE campanha SET status = 'ativo', aprovado_em = now(), id_admin = (SELECT public.id_usuario_atual()) WHERE id_campanha = 13`
      : `UPDATE campanha SET status = '${st}' WHERE id_campanha = 13`,
  ])),
};
// Várias regras violadas de uma vez (ver o aviso no topo do arquivo).
const ORDEM = {
  meta_abaixo_do_minimo_e_prazo_curto_e_envio: `UPDATE campanha SET meta_financeira = 1, data_fim = now() + interval '3 days', status = 'aguardando_aprovacao' WHERE id_campanha = 13`,
  titulo_e_status_em_ativa: `UPDATE campanha SET titulo = 'x', status = 'sucesso' WHERE id_campanha = 13`,
  aprovar_e_mexer_na_meta: `UPDATE campanha SET meta_financeira = meta_financeira + 5, status = 'ativo', aprovado_em = now(), id_admin = (SELECT public.id_usuario_atual()) WHERE id_campanha = 13`,
  apagar_e_status: `UPDATE campanha SET data_inicio = now() - interval '9 days', data_fim = now() - interval '3 days' WHERE id_campanha = 13`,
};
const USUARIOS = { anonimo: null, admin_1: 1, dono_14: 14, outro_pesquisador_12: 12, usuario_comum_23: 23 };

const resultados = {};
let contador = 0;
for (const [nomeEstado, preparo] of Object.entries(ESTADOS)) {
  for (const [nomeUsuario, u] of Object.entries(USUARIOS)) {
    for (const [nomeOp, sql] of Object.entries(OPERACOES)) {
      resultados[`${nomeEstado}|${nomeUsuario}|${nomeOp}`] = await comoUsuario(db, u, sql, preparo);
      contador++;
    }
    for (const [nomeOp, sql] of Object.entries(ORDEM)) {
      resultados[`ordem|${nomeEstado}|${nomeUsuario}|${nomeOp}`] = await comoUsuario(db, u, sql, preparo);
      contador++;
    }
  }
}

// Distribuição de resultados, só para o executor mostrar que a grade tem variedade (e não é tudo "erro").
const dist = {};
for (const v of Object.values(resultados)) dist[v] = (dist[v] ?? 0) + 1;
console.log('distribuição:', JSON.stringify(dist));

const { diferencas, gravou } = compararOuGravar('campanha', resultados);
if (diferencas.length) {
  console.log(`✘ ${diferencas.length} diferença(s) contra o snapshot (as 15 primeiras):`);
  for (const d of diferencas.slice(0, 15)) console.log('  ', d);
}
resumo(gravou ? contador : contador, diferencas.length);
