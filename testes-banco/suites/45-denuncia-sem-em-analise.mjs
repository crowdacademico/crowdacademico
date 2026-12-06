// Denúncia sem "em análise": vai direto de pendente para resolvida ou improcedente. O valor continua no
// tipo status_denuncia, fora de uso; quem barra é CK_DENUNCIA_SEM_EM_ANALISE.
import { montarBanco, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0])[0];

const MODERADOR = 3;
const pendente = await um(`SELECT min(id_denuncia) FROM denuncia WHERE status = 'pendente' AND id_usuario <> ${MODERADOR}`);

caso('o seed não tem denúncia em análise', await um(`SELECT count(*)::int FROM denuncia WHERE status = 'em_analise'`), 0);
caso(
  'a moderação não põe em análise (23514)',
  await comoUsuario(db, MODERADOR, `UPDATE denuncia SET status = 'em_analise' WHERE id_denuncia = ${pendente}`),
  'ERRO 23514',
);
caso(
  'a moderação julga direto de pendente para resolvida',
  await comoUsuario(db, MODERADOR, `UPDATE denuncia SET status = 'resolvida', justificativa_moderacao = 'Confirmada.' WHERE id_denuncia = ${pendente}`),
  'OK linhas=1',
);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
