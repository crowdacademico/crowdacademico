// contar_metricas_dashboard() (03, [03-M]): `sessoes_ativas` conta PESSOAS com login ou renovação recente, não
// sessões. A mesma pessoa em dois aparelhos conta uma vez; sessão fora da janela, revogada ou vencida não conta.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const ADMIN = 1;
const sessao = (u, criado, extra = '') =>
  `INSERT INTO sessao (id_usuario, refresh_token_hash, criado_em, expira_em${extra ? ', revogado_em' : ''})
   VALUES (${u}, md5(random()::text), ${criado}, now() + interval '30 days'${extra ? ', ' + extra : ''});`;

async function contarDepois(preparo) {
  await db.exec('BEGIN');
  try {
    await db.exec('DELETE FROM sessao;' + preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${ADMIN}',true)`);
    const r = await db.query('SELECT sessoes_ativas FROM public.contar_metricas_dashboard()');
    return r.rows[0].sessoes_ativas;
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}

caso('mesma pessoa em dois aparelhos conta uma vez', await contarDepois(sessao(5, 'now()') + sessao(5, "now() - interval '5 minutes'")), 1);
caso('duas pessoas contam duas', await contarDepois(sessao(5, 'now()') + sessao(6, 'now()')), 2);
caso('sessão fora da janela (2 horas) não conta', await contarDepois(sessao(5, "now() - interval '2 hours'")), 0);
caso('sessão revogada não conta', await contarDepois(sessao(5, 'now()', 'now()')), 0);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
