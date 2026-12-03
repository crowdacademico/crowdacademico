// RF-098: o comentário endossado sobrevive ao encerramento normal, mas some junto quando a moderação
// encerra a campanha (pol_comentario_select só mostra o endossado de campanha que a pessoa enxerga). Banco do deploy,
// sem a leitura liberada de desenvolvimento. Tudo em BEGIN ... ROLLBACK.
import { montarBancoDoDeploy } from '../comum.mjs';

const db = await montarBancoDoDeploy();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};

// Um comentário endossado gravado direto numa campanha, e quantos cada um enxerga. As campanhas são achadas no seed
// pela situação: a encerrada por moderação, a de sucesso e a encerrada antes do prazo com o pedido aprovado.
const ver = async (u, idCampanha) => {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL session_replication_role = replica');
    await db.exec(`INSERT INTO comentario (id_campanha, id_pesquisador, conteudo, ativo, endossado, ordem_endosso) VALUES (${idCampanha}, NULL, 'teste RF-098', TRUE, TRUE, 99)`);
    await db.exec('RESET session_replication_role');
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${u ?? ''}',true)`);
    return (await db.query(`SELECT count(*)::int n FROM comentario WHERE id_campanha = ${idCampanha} AND conteudo = 'teste RF-098'`)).rows[0].n;
  } finally {
    await db.exec('ROLLBACK');
  }
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0])[0];
const MODERACAO = await um("SELECT min(id_campanha) FROM campanha WHERE status = 'encerrado_moderacao'");
const SUCESSO = await um("SELECT min(id_campanha) FROM campanha WHERE status = 'sucesso'");
const ANTES_DO_PRAZO = await um(`SELECT min(c.id_campanha) FROM campanha c JOIN solicitacao_encerramento s USING (id_campanha)
  WHERE c.status = 'encerrado' AND s.status = 'aprovado' AND s.id_admin IS NOT NULL`);
const donoModeracao = await um(`SELECT id_usuario FROM campanha WHERE id_campanha = ${MODERACAO}`);
const COMUM = 18;

caso('campanha encerrada pela moderação: quem não está logado não vê o endossado', await ver(null, MODERACAO), 0);
caso('campanha encerrada pela moderação: conta comum não vê o endossado', await ver(COMUM, MODERACAO), 0);
caso('campanha encerrada pela moderação: o dono continua vendo', await ver(donoModeracao, MODERACAO), 1);
caso('campanha encerrada pela moderação: o admin continua vendo', await ver(1, MODERACAO), 1);
caso('campanha concluída (sucesso): o endossado sobrevive ao encerramento', await ver(null, SUCESSO), 1);
caso('campanha encerrada antes do prazo: o endossado continua visível', await ver(COMUM, ANTES_DO_PRAZO), 1);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
