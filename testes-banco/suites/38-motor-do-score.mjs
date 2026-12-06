// Motor do score: cada subitem vale a sua parte da dimensão (peso / soma dos ativos); no histórico, encerramento
// direto e moderação ficam fora, e o encerramento com o admin conta como não concluída; a reputação tem duas
// partes (perfil e campanhas) que zeram em score_denuncias_para_zerar; a tela do admin edita peso, ativo e as
// faixas, e editar faixa recalcula o rótulo.
import { montarBanco, comoUsuario } from '../comum.mjs';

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

// Roda os comandos (como app_nestjs e o usuário u, ou como dono do banco com u = null), confere as regras adiadas e
// lê a consulta, tudo numa transação desfeita no fim.
const medir = async (u, comandos, consulta) => {
  await db.exec('BEGIN');
  let r;
  try {
    if (u !== null) {
      await db.exec('SET LOCAL ROLE app_nestjs');
      await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    }
    for (const c of comandos) await db.exec(c);
    await db.exec('SET CONSTRAINTS ALL IMMEDIATE');
    await db.exec('RESET ROLE');
    r = await um(consulta);
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
};
const sem = (sql) => `SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`;

// Pesos proporcionais
caso('perfil: Ana tem tudo (30); Beatriz não tem outro link (24)', await um('select public.calcular_score_perfil_academico(8) || \',\' || public.calcular_score_perfil_academico(13)'), '30,24');
caso(
  'mudar o peso da dimensão não exige mexer nos subitens (perfil 30 -> 40: Ana 40)',
  await medir(ADMIN, ["UPDATE score_config SET peso = CASE nome WHEN 'perfil_academico' THEN 40 ELSE 15 END WHERE nome IN ('perfil_academico', 'historico_plataforma')"], 'select public.calcular_score_perfil_academico(8)'),
  '40',
);
caso(
  'desativar o "outro link" redistribui a parte dele (Beatriz, sem outro link, sobe de 24 para 30)',
  await medir(ADMIN, ["UPDATE score_config SET ativo = FALSE WHERE nome = 'linkedin'"], 'select public.calcular_score_perfil_academico(13)'),
  '30',
);
caso('editar peso recalcula todo mundo (score_atual da Beatriz muda junto: 79 -> 85)', await medir(ADMIN, ["UPDATE score_config SET ativo = FALSE WHERE nome = 'linkedin'"], 'select score_atual from perfil_pesquisador where id_usuario = 13'), '85');

// Travas da tela
caso('peso negativo: 90030', await comoUsuario(db, ADMIN, "UPDATE score_config SET peso = -1 WHERE nome = 'linkedin'"), 'ERRO 90030');
caso('dimensão sem nenhum subitem ativo: 90031', await comoUsuario(db, ADMIN, "UPDATE score_config SET ativo = FALSE WHERE nome IN ('denuncias_perfil', 'denuncias_campanha')"), 'ERRO 90031');
caso('dimensões somando 90: 90017', await comoUsuario(db, ADMIN, "UPDATE score_config SET peso = 20 WHERE nome = 'reputacao_comunidade'"), 'ERRO 90017');
caso('o app não muda o nome do item (a estrutura que o motor lê): 42501', await comoUsuario(db, ADMIN, "UPDATE score_config SET nome = 'x' WHERE nome = 'linkedin'"), 'ERRO 42501');
caso('o app não muda o pai do item: 42501', await comoUsuario(db, ADMIN, 'UPDATE score_config SET id_pai = NULL WHERE nome = \'linkedin\''), 'ERRO 42501');
caso('sem score_editar, a edição não pega nenhuma linha', await comoUsuario(db, 12, "UPDATE score_config SET peso = 9 WHERE nome = 'linkedin'"), 'OK linhas=0');

// Faixas
caso(
  'mudar a faixa recalcula o rótulo (Atenção 0-21: Gabriel, 22, vira Em Construção)',
  await medir(
    ADMIN,
    ["UPDATE score_rotulo SET score_minimo = CASE rotulo WHEN 'Em Construção' THEN 22 ELSE score_minimo END, score_maximo = CASE rotulo WHEN 'Atenção' THEN 21 ELSE score_maximo END WHERE rotulo IN ('Atenção', 'Em Construção')"],
    'select distinct r.rotulo from score_pesquisador sp join score_rotulo r using (id_rotulo) where sp.id_usuario = 17',
  ),
  'Em Construção',
);
caso('faixa com buraco: 90018', await comoUsuario(db, ADMIN, "UPDATE score_rotulo SET score_maximo = 20 WHERE rotulo = 'Atenção'"), 'ERRO 90018');
caso('o app não liga nem desliga faixa: 42501', await comoUsuario(db, ADMIN, "UPDATE score_rotulo SET ativo = FALSE WHERE rotulo = 'Atenção'"), 'ERRO 42501');

// Histórico
caso('a penalidade fixa saiu (sem chave score_penalidade_*)', await um("select count(*) from configuracoes where chave like 'score_penalidade%'"), '0');
caso(
  'vencer sem a meta só baixa a taxa de conclusão (Renata: 25 -> 10, sem os -3 do abandono)',
  await medir(null, [sem("UPDATE campanha SET status = 'nao_atingido' WHERE id_campanha = 8")], 'select public.calcular_score_historico(11)'),
  '10',
);
const campanhaRenata = (comAdmin) => [
  sem(`INSERT INTO campanha (id_usuario, id_admin, id_area_conhecimento, titulo, modelo, meta_financeira, taxa_plataforma, descricao, data_inicio, data_fim, status, aprovado_em, encerrado_em)
       SELECT 11, 1, id_area_conhecimento, 'Campanha encerrada antes do prazo', 'flexivel', 1000, 5, 'x', now() - interval '20 days', now() + interval '20 days', 'encerrado', now() - interval '21 days', now()
       FROM area_conhecimento WHERE codigo_cnpq = '4.05.00.00'`),
  sem(`INSERT INTO solicitacao_encerramento (id_campanha, justificativa_pesquisador, status, id_admin, avaliado_em)
       SELECT max(id_campanha), 'Motivo', 'aprovado', ${comAdmin ? 1 : 'NULL'}, now() FROM campanha`),
];
caso('encerramento direto (sem contribuição) não entra na conclusão (Renata continua 25)', await medir(null, campanhaRenata(false), 'select public.calcular_score_historico(11)'), '25');
caso('encerramento aprovado pelo administrador conta como não concluída (Renata 18)', await medir(null, campanhaRenata(true), 'select public.calcular_score_historico(11)'), '18');
caso('encerramento por moderação não entra na conclusão (Vinícius: só os 10 da aprovação)', await um('select public.calcular_score_historico(16)'), '10');

// Reputação
caso('perfil zera em 3 procedentes; 3 procedentes na MESMA campanha contam 1 (Vinícius: 0 + 10)', await um('select public.calcular_score_reputacao(16)'), '10');
caso('1 procedente contra o perfil tira 1/3 da parte do perfil (Eduardo 22)', await um('select public.calcular_score_reputacao(12)'), '22');
caso(
  'score_denuncias_para_zerar = 5 muda a conta (Eduardo 23)',
  await medir(null, ["UPDATE configuracoes SET valor = '5' WHERE chave = 'score_denuncias_para_zerar'"], 'select public.calcular_score_reputacao(12)'),
  '23',
);
caso(
  'denúncia contra a campanha julgada procedente recalcula a dona (Beatriz 79 -> 74)',
  await medir(
    ADMIN,
    ["UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Confirmada.' WHERE id_denuncia = (SELECT min(id_denuncia) FROM denuncia WHERE id_campanha_alvo = 10 AND status = 'pendente')"],
    'select score_atual from perfil_pesquisador where id_usuario = 13',
  ),
  '74',
);
caso(
  'duas procedentes na mesma campanha contam uma vez só (Beatriz continua 74)',
  await medir(
    null,
    [sem("INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo, relato) SELECT 19, 10, id_motivo, 'segunda' FROM motivo_denuncia WHERE descricao = 'Campanha sem viabilidade metodológica'"),
     "UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Confirmada.' WHERE id_campanha_alvo = 10 AND status = 'pendente'"],
    'select score_atual from perfil_pesquisador where id_usuario = 13',
  ),
  '74',
);
{
  await db.exec('BEGIN');
  await db.exec("UPDATE score_pesquisador SET calculado_em = '2000-01-01' WHERE id_usuario = 13");
  await db.exec(`SET LOCAL ROLE app_nestjs; select set_config('app.id_usuario_atual','19',true)`);
  await db.exec("INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo, relato) SELECT 19, 10, id_motivo, 't' FROM motivo_denuncia WHERE tipo = 'campanha' LIMIT 1");
  await db.exec('RESET ROLE');
  const r = await um("select bool_or(calculado_em > '2001-01-01') from score_pesquisador where id_usuario = 13");
  await db.exec('ROLLBACK');
  caso('denúncia pendente contra a campanha não recalcula ninguém', r, 'false');
}

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
