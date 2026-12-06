// Conflito de interesse (CT-11 do TCC): quem aprova uma campanha não pode ser o dono dela, nem quando o
// dono é administrador com a permissão de aprovar (92044, fn_valida_transicao_campanha, 05). O mesmo vale para o
// pedido de encerramento antecipado: o dono não decide o próprio pedido (92045, decidir_solicitacao_encerramento, 03)
// nem encerra a campanha por UPDATE direto com a permissão de decidir. O encerramento sem contribuição, que é do
// próprio dono (RF-068), continua valendo.
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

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

const aguardando = await um("select id_campanha from campanha where status = 'aguardando_aprovacao' order by id_campanha limit 1");
const donoOriginal = await um(`select id_usuario from campanha where id_campanha = ${aguardando}`);
const aprovar = `UPDATE campanha SET status = 'ativo', aprovado_em = now(), id_admin = ${ADMIN} WHERE id_campanha = ${aguardando}`;
const ADMIN_DONO = replica(`UPDATE campanha SET id_usuario = ${ADMIN} WHERE id_campanha = ${aguardando}`);

caso('seed: existe campanha aguardando aprovação, de outra pessoa', `${aguardando !== undefined} ${donoOriginal !== ADMIN}`, 'true true');
caso('admin aprova a campanha de outra pessoa', await comoUsuario(db, ADMIN, aprovar), 'OK linhas=1');
caso('admin dono da campanha não aprova a própria: 92044', await comoUsuario(db, ADMIN, aprovar, ADMIN_DONO), 'ERRO 92044');
caso('o pesquisador dono, sem a permissão, continua recebendo 92001', await comoUsuario(db, donoOriginal, aprovar), 'ERRO 92001');
caso('rejeitar continua com a regra de sempre (sem histórico na mesma transação: 91028), a trava nova é só na aprovação', await comoUsuario(db, ADMIN, `UPDATE campanha SET status = 'rejeitado', id_admin = ${ADMIN} WHERE id_campanha = ${aguardando}`, ADMIN_DONO), 'ERRO 91028');
caso(
  'a mensagem do 92044 explica o que fazer',
  await (async () => {
    await db.exec('BEGIN');
    try {
      await db.exec(ADMIN_DONO);
      await db.exec('SET LOCAL ROLE app_nestjs');
      await db.query(`select set_config('app.id_usuario_atual','${ADMIN}',true)`);
      await db.query(aprovar);
      return 'sem erro';
    } catch (e) {
      return e.message;
    } finally {
      await db.exec('ROLLBACK').catch(() => {});
    }
  })(),
  'Você não pode aprovar a sua própria campanha. Outro administrador precisa fazer a aprovação.',
);

// Encerramento antecipado: campanha 10 (dona 13) tem pedido pendente no seed.
const PENDENTE_10 = "(SELECT id_solicitacao_encerramento FROM solicitacao_encerramento WHERE id_campanha = 10 AND status = 'pendente')";
const decidir = (aprovarPedido) => `SELECT public.decidir_solicitacao_encerramento(${PENDENTE_10}, ${aprovarPedido}, 'Decisão de teste')`;
const ADMIN_DONO_10 = replica(`UPDATE campanha SET id_usuario = ${ADMIN} WHERE id_campanha = 10`);
caso('admin decide o pedido de encerramento de outra pessoa', await comoUsuario(db, ADMIN, decidir(false)), 'OK');
caso('admin dono não aprova o próprio pedido de encerramento: 92045', await comoUsuario(db, ADMIN, decidir(true), ADMIN_DONO_10), 'ERRO 92045');
caso('admin dono não rejeita o próprio pedido de encerramento: 92045', await comoUsuario(db, ADMIN, decidir(false), ADMIN_DONO_10), 'ERRO 92045');
caso(
  'admin dono não encerra a própria campanha por UPDATE direto: 92001',
  await comoUsuario(db, ADMIN, "UPDATE campanha SET status = 'encerrado' WHERE id_campanha = 10", ADMIN_DONO_10),
  'ERRO 92001',
);
caso('admin encerra por UPDATE direto a campanha de outra pessoa (regra de antes)', await comoUsuario(db, ADMIN, "UPDATE campanha SET status = 'encerrado' WHERE id_campanha = 10"), 'OK linhas=1');

// RF-068: o encerramento sem contribuição é do próprio dono, mesmo admin (campanha 24, ativa e sem apoio no seed).
caso(
  'admin dono encerra a própria campanha sem contribuição (RF-068)',
  await comoUsuario(db, ADMIN, "SELECT public.encerrar_campanha_sem_contribuicao(24, 'Vou reformular o projeto.')", replica(`UPDATE campanha SET id_usuario = ${ADMIN} WHERE id_campanha = 24`)),
  'OK',
);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
