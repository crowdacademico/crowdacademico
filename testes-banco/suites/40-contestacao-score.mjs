// Contestação do score (RF-033, opção B2): mora na própria denúncia. Só o penalizado contesta, só denúncia
// procedente, uma vez por denúncia e uma esperando análise por vez; a moderação aceita (a denúncia vira improcedente
// e a nota se recalcula) ou recusa, sempre com justificativa; enquanto espera, a denúncia não muda por fora; quem
// denunciou não decide; o pesquisador nunca vê quem o denunciou.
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
const EDUARDO = 12;
const VINICIUS = 16;
// Os números saem antes, como dono do banco: o pesquisador não lê a tabela de denúncia.
const DO_EDUARDO = await um(`SELECT id_denuncia FROM denuncia WHERE id_pesquisador_alvo = ${EDUARDO} AND status = 'resolvida'`);
const DO_VINICIUS = await um(`SELECT min(id_denuncia) FROM denuncia WHERE id_pesquisador_alvo = ${VINICIUS} AND contestacao IS NULL`);
// A campanha 16, do Vinícius, foi encerrada por moderação depois de denúncias procedentes.
const DA_CAMPANHA_16 = await um('SELECT min(id_denuncia) FROM denuncia WHERE id_campanha_alvo = 16');
const contestar = (id, texto = 'A penalidade é injusta.') => `SELECT public.contestar_denuncia(${id}, '${texto}')`;
const decidir = (id, aceitar, texto) => `SELECT public.decidir_contestacao(${id}, ${aceitar}, ${texto === null ? 'NULL' : `'${texto}'`})`;
const LIBERA_EDUARDO = `UPDATE denuncia SET contestacao = NULL, contestacao_status = NULL, contestada_em = NULL WHERE id_denuncia = ${DO_EDUARDO}`;

// Seed
caso('seed: uma contestação esperando (Eduardo), uma aceita (Gabriel) e uma recusada (Vinícius)', await um("select string_agg(contestacao_status::text, ',' order by contestacao_status) from denuncia where contestacao_status is not null"), 'pendente,aceita,recusada');

// Contestar
caso('quem não é o penalizado não contesta: 92034', await comoUsuario(db, 12, contestar(DO_VINICIUS)), 'ERRO 92034');
caso('contestar sem texto: 90032', await comoUsuario(db, VINICIUS, contestar(DO_VINICIUS, ' ')), 'ERRO 90032');
caso('denúncia já contestada: 91045', await comoUsuario(db, EDUARDO, contestar(DO_EDUARDO)), 'ERRO 91045');
caso('uma esperando análise por vez: 91046', await comoUsuario(db, VINICIUS, contestar(DO_VINICIUS), `UPDATE denuncia SET contestacao = 'x', contestacao_status = 'pendente', contestada_em = NOW(), justificativa_contestacao = NULL WHERE id_pesquisador_alvo = ${VINICIUS} AND id_usuario = 8`), 'ERRO 91046');
caso('o dono da campanha denunciada contesta (Vinícius, campanha 16)', await comoUsuario(db, VINICIUS, contestar(DA_CAMPANHA_16)), 'OK');
caso('denúncia não procedente não se contesta: 91044', await comoUsuario(db, VINICIUS, contestar(DO_VINICIUS), `UPDATE denuncia SET status = 'improcedente' WHERE id_denuncia = ${DO_VINICIUS}`), 'ERRO 91044');
caso('o app não grava contestação direto: 42501', await comoUsuario(db, EDUARDO, `UPDATE denuncia SET contestacao = 'x' WHERE id_denuncia = ${DO_EDUARDO}`), 'ERRO 42501');
caso('o app não cria denúncia já julgada: 42501', await comoUsuario(db, 19, "INSERT INTO denuncia (id_usuario, id_campanha_alvo, id_motivo, status) SELECT 19, 10, id_motivo, 'resolvida' FROM motivo_denuncia WHERE tipo = 'campanha' LIMIT 1"), 'ERRO 42501');

// Ver as próprias
{
  await db.exec('BEGIN');
  await db.exec(`SET LOCAL ROLE app_nestjs; select set_config('app.id_usuario_atual','${VINICIUS}',true)`);
  const n = await um('SELECT count(*) FROM public.denuncias_contra_mim()');
  await db.exec('ROLLBACK');
  caso('o pesquisador vê as procedentes contra ele (3 no perfil, 3 na campanha 16)', n, '6');
}
caso('a lista não tem a coluna de quem denunciou', await um("select count(*) from pg_proc p, unnest(p.proargnames) a where p.proname = 'denuncias_contra_mim' and a in ('id_usuario', 'nome_denunciante')"), '0');

// Decidir
caso('sem permissão não decide: 92035', await comoUsuario(db, EDUARDO, decidir(DO_EDUARDO, true, 'x')), 'ERRO 92035');
caso('decidir sem justificativa: 90033', await comoUsuario(db, ADMIN, decidir(DO_EDUARDO, false, null)), 'ERRO 90033');
caso('quem denunciou não decide a contestação: 92006', await comoUsuario(db, 8, decidir(DO_EDUARDO, true, 'x'), "INSERT INTO usuario_papel (id_usuario, id_papel) SELECT 8, id_papel FROM papel WHERE codigo = 'moderador' ON CONFLICT DO NOTHING"), 'ERRO 92006');
caso('decidir contestação que não está esperando: 91047', await comoUsuario(db, ADMIN, decidir(DO_EDUARDO, true, 'x'), LIBERA_EDUARDO), 'ERRO 91047');
caso('enquanto espera, a denúncia não muda por fora: 91048', await comoUsuario(db, ADMIN, `UPDATE denuncia SET status = 'improcedente' WHERE id_denuncia = ${DO_EDUARDO}`), 'ERRO 91048');
{
  await db.exec('BEGIN');
  await db.exec(`SET LOCAL ROLE app_nestjs; select set_config('app.id_usuario_atual','${ADMIN}',true)`);
  await db.query(decidir(DO_EDUARDO, true, 'O diploma foi conferido; a denúncia não procede.'));
  await db.exec('RESET ROLE');
  const r = await um(`select status || ' ' || contestacao_status || ' ' || justificativa_contestacao from denuncia where id_denuncia = ${DO_EDUARDO}`);
  const nota = await um(`select score_atual from perfil_pesquisador where id_usuario = ${EDUARDO}`);
  const log = await um("select count(*) from log_auditoria where tabela = 'denuncia' and id_usuario_responsavel = 1");
  await db.exec('ROLLBACK');
  caso('aceitar: a denúncia vira improcedente, com a justificativa', r, 'improcedente aceita O diploma foi conferido');
  caso('aceitar: a nota se recalcula sozinha (Eduardo 51 -> 54)', nota, '54');
  caso('aceitar: a decisão entra no log de auditoria', Number(log) >= 2, 'true');
}
{
  await db.exec('BEGIN');
  await db.exec(`SET LOCAL ROLE app_nestjs; select set_config('app.id_usuario_atual','${ADMIN}',true)`);
  await db.query(decidir(DO_EDUARDO, false, 'O título não foi confirmado pela instituição.'));
  await db.exec('RESET ROLE');
  const r = await um(`select status || ' ' || contestacao_status from denuncia where id_pesquisador_alvo = ${EDUARDO} and contestacao is not null`);
  const nota = await um(`select score_atual from perfil_pesquisador where id_usuario = ${EDUARDO}`);
  await db.exec('ROLLBACK');
  caso('recusar: a denúncia continua procedente e a nota não muda', `${r} ${nota}`, 'resolvida recusada 51');
}

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
