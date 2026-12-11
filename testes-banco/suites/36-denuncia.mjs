// Módulo 19-denuncia: alvo válido (campanha ativa, perfil de pesquisador, nunca a si mesmo), quem julga
// só muda status e justificativa, quem denunciou não julga, e encerrar_campanha_por_denuncia() resolve a denúncia e
// encerra a campanha juntas (RF-106, RF-029, RF-111, RF-112, RF-114).
import { montarBanco, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido).startsWith(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const ADMIN = 1;
const MODERADOR = await um("select u.id_usuario from usuario u where u.email = 'moderador@crowdacademico.com.br'");
const CONTA_COMUM = 22; // Rafael, conta comum sem nenhuma denúncia
// A campanha 10 (no ar) é da pesquisadora 13 e já foi denunciada pela conta 18.
const DONA_10 = 13;
const JA_DENUNCIOU_10 = 18;
const motivo = (descricao) => `(SELECT id_motivo FROM motivo_denuncia WHERE descricao = '${descricao}')`;
const MC = motivo('Campanha com informações falsas ou enganosas');
const MP = motivo('Perfil com dados acadêmicos falsos');
const denunciar = (alvo, m) => `INSERT INTO denuncia (id_usuario, ${alvo.campanha ? 'id_campanha_alvo' : 'id_pesquisador_alvo'}, id_motivo, relato)
  VALUES (public.id_usuario_atual(), ${alvo.campanha ?? alvo.perfil}, ${m}, 'teste')`;
const idDenuncia = (usuario, campanha) => `(SELECT id_denuncia FROM denuncia WHERE id_usuario = ${usuario} AND id_campanha_alvo = ${campanha})`;

// Criar
caso('conta comum denuncia campanha ativa', await comoUsuario(db, CONTA_COMUM, denunciar({ campanha: 10 }, MC)), 'OK');
caso('campanha em rascunho: 91035', await comoUsuario(db, CONTA_COMUM, denunciar({ campanha: 13 }, MC)), 'ERRO 91035');
caso('campanha encerrada (sucesso): 91035', await comoUsuario(db, CONTA_COMUM, denunciar({ campanha: 1 }, MC)), 'ERRO 91035');
caso('o dono denuncia a própria campanha: 92029', await comoUsuario(db, DONA_10, denunciar({ campanha: 10 }, MC)), 'ERRO 92029');
caso('conta comum denuncia perfil de pesquisador', await comoUsuario(db, CONTA_COMUM, denunciar({ perfil: 12 }, MP)), 'OK');
caso('perfil de quem não é pesquisador: 90026', await comoUsuario(db, CONTA_COMUM, denunciar({ perfil: 18 }, MP)), 'ERRO 90026');
caso('o próprio perfil: 92029', await comoUsuario(db, 12, denunciar({ perfil: 12 }, MP)), 'ERRO 92029');
caso('motivo de perfil em denúncia de campanha: 90005', await comoUsuario(db, CONTA_COMUM, denunciar({ campanha: 10 }, MP)), 'ERRO 90005');
caso('segunda denúncia da mesma conta na mesma campanha: 23505', await comoUsuario(db, JA_DENUNCIOU_10, denunciar({ campanha: 10 }, MC)), 'ERRO 23505');

// Ver a campanha denunciada: a 16 foi encerrada pela moderação depois de denúncias procedentes; a 13 é um rascunho sem denúncia.
// Leitura com RLS: o bloco dá erro P0002 quando a sessão não enxerga a campanha.
const ve = (campanha) => `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM campanha WHERE id_campanha = ${campanha}) THEN RAISE EXCEPTION USING ERRCODE = 'P0002'; END IF; END $$`;
caso('moderador vê a campanha denunciada, já encerrada pela moderação', await comoUsuario(db, MODERADOR, ve(16)), 'OK');
caso('moderador não vê campanha sem denúncia fora do ar (rascunho)', await comoUsuario(db, MODERADOR, ve(13)), 'ERRO P0002');
caso('conta comum não vê a campanha encerrada pela moderação', await comoUsuario(db, CONTA_COMUM, ve(16)), 'ERRO P0002');

// Julgar
caso('moderador muda status e justificativa', await comoUsuario(db, MODERADOR, `UPDATE denuncia SET status = 'improcedente', justificativa_moderacao = 'Não procede.' WHERE id_denuncia = ${idDenuncia(JA_DENUNCIOU_10, 10)}`), 'OK linhas=1');
caso('moderador não altera o relato do denunciante: 42501', await comoUsuario(db, MODERADOR, `UPDATE denuncia SET relato = 'outro' WHERE id_denuncia = ${idDenuncia(JA_DENUNCIOU_10, 10)}`), 'ERRO 42501');
caso('conta comum não julga (nenhuma linha)', await comoUsuario(db, CONTA_COMUM, `UPDATE denuncia SET status = 'resolvida' WHERE id_denuncia = ${idDenuncia(JA_DENUNCIOU_10, 10)}`), 'OK linhas=0');
caso(
  'quem denunciou não julga a própria denúncia: 92006',
  await comoUsuario(db, MODERADOR, `UPDATE denuncia SET status = 'resolvida' WHERE id_usuario = ${MODERADOR}`, `SET LOCAL session_replication_role = replica; INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo) VALUES (${MODERADOR}, 10, ${MC}); SET LOCAL session_replication_role = origin;`),
  'ERRO 92006',
);
caso(
  'justificativa acima do limite de configuracoes: 90003',
  await comoUsuario(db, MODERADOR, `UPDATE denuncia SET justificativa_moderacao = '${'x'.repeat(21)}' WHERE id_denuncia = ${idDenuncia(JA_DENUNCIOU_10, 10)}`, "UPDATE configuracoes SET valor = '20' WHERE chave = 'limite_caracteres_justificativa_denuncia'"),
  'ERRO 90003',
);

// Encerrar campanha por denúncia
const encerrar = (id, texto = 'Área de coleta sem autorização, confirmada.') => `SELECT public.encerrar_campanha_por_denuncia(${id}, '${texto}')`;
{
  await db.exec('BEGIN');
  await db.query(`select set_config('app.id_usuario_atual', '${MODERADOR}', true)`);
  await db.exec('SET LOCAL ROLE app_nestjs');
  const id = await um(encerrar(idDenuncia(JA_DENUNCIOU_10, 10)));
  await db.exec('RESET ROLE');
  const camp = await um("select status from campanha where id_campanha = 10");
  const den = await um(`select status || ' | ' || justificativa_moderacao from denuncia where id_denuncia = ${idDenuncia(JA_DENUNCIOU_10, 10)}`);
  const log = await um("select count(*)::int from log_auditoria where tabela in ('campanha', 'denuncia') and ocorrido_em >= now() - interval '1 minute'");
  await db.exec('ROLLBACK');
  caso('moderador encerra: campanha 10 encerrada por moderação', `${id} ${camp}`, '10 encerrado_moderacao');
  caso('moderador encerra: a denúncia vira procedente com a justificativa', den, 'resolvida | Área de coleta sem autorização');
  caso('moderador encerra: o log registra a decisão e o encerramento', log >= 2, true);
}
caso('sem justificativa: 90027', await comoUsuario(db, MODERADOR, encerrar(idDenuncia(JA_DENUNCIOU_10, 10), ' ')), 'ERRO 90027');
caso('pesquisadora sem permissão: 92030', await comoUsuario(db, 13, encerrar(idDenuncia(JA_DENUNCIOU_10, 10))), 'ERRO 92030');
caso('denúncia de perfil: 91036', await comoUsuario(db, MODERADOR, encerrar(`(SELECT min(id_denuncia) FROM denuncia WHERE id_pesquisador_alvo IS NOT NULL)`)), 'ERRO 91036');
caso('campanha que não está ativa: 91037', await comoUsuario(db, MODERADOR, encerrar(idDenuncia(18, 16))), 'ERRO 91037');
caso(
  'quem denunciou não encerra pela própria denúncia: 92006',
  await comoUsuario(db, MODERADOR, encerrar(`(SELECT id_denuncia FROM denuncia WHERE id_usuario = ${MODERADOR})`), `SET LOCAL session_replication_role = replica; INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo) VALUES (${MODERADOR}, 10, ${MC}); SET LOCAL session_replication_role = origin;`),
  'ERRO 92006',
);

// Seed
caso('seed: os scores do seed (pesquisadores 8 a 17)', (await db.query('select string_agg(score_atual::text, \',\' order by id_usuario) s from perfil_pesquisador where id_usuario between 8 and 17')).rows[0].s, '100,73,69,78,51,79,52,46,24,22');
caso('seed: toda denúncia decidida tem justificativa', await um("select count(*)::int from denuncia where status in ('resolvida','improcedente') and justificativa_moderacao is null"), '0');
caso('seed: ninguém denuncia a própria campanha', await um('select count(*)::int from denuncia d join campanha c on c.id_campanha = d.id_campanha_alvo where c.id_usuario = d.id_usuario'), '0');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
