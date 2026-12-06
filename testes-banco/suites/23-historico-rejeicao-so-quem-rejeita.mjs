// pol_historicorej_insert (04, [04-E-6]): só quem tem campanha_rejeitar grava em historico_rejeicao, e só em nome
// próprio (id_admin = quem está logado). Sem isso, qualquer conta logada gravaria rejeição falsa na
// campanha dos outros e consumiria os reenvios dela. A cascata de suspender_pesquisador() (SECURITY DEFINER) continua
// gravando.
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
const OUTRO_ADMIN = 2;
// Donos das campanhas 1 e 2, lidos do seed; pesquisador não tem campanha_rejeitar.
const dono = async (id) => (await db.query(`SELECT id_usuario AS u FROM campanha WHERE id_campanha = ${id}`)).rows[0].u;
const DONO_1 = await dono(1);
const PESQUISADOR = await dono(2);
const rejeicao = (idAdmin) =>
  `INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa)
   VALUES (1, ${DONO_1}, 'Campanha 1', ${idAdmin}, 'teste')`;

caso('pesquisador sem permissão grava rejeição falsa', await comoUsuario(db, PESQUISADOR, rejeicao(PESQUISADOR)), 'ERRO 42501');
caso('conta sem login grava rejeição', await comoUsuario(db, null, rejeicao(ADMIN)), 'ERRO 42501');
caso('admin grava em nome de outro admin', await comoUsuario(db, ADMIN, rejeicao(OUTRO_ADMIN)), 'ERRO 42501');
caso('admin grava em nome próprio', await comoUsuario(db, ADMIN, rejeicao(ADMIN)), 'OK linhas=1');

// Cascata: suspender o pesquisador rejeita a campanha dele que está na fila e grava o histórico.
await db.exec('BEGIN');
let cascata;
try {
  const antes = (await db.query('SELECT count(*)::INT AS n FROM historico_rejeicao WHERE id_campanha = 2')).rows[0].n;
  await db.exec(replica("UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = 2"));
  await db.exec('SET LOCAL ROLE app_nestjs');
  await db.query(`select set_config('app.id_usuario_atual','${ADMIN}',true)`);
  await db.query(`SELECT public.suspender_pesquisador(${PESQUISADOR}, now() + interval '1 day', 'teste')`);
  const r = await db.query('SELECT count(*)::INT AS n FROM historico_rejeicao WHERE id_campanha = 2');
  cascata = 'novas=' + (r.rows[0].n - antes);
} catch (e) {
  cascata = 'ERRO ' + (e.code ?? e.message);
}
await db.exec('ROLLBACK').catch(() => {});
caso('suspender pesquisador ainda grava a rejeição em cascata', cascata, 'novas=1');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
