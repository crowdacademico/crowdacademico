// RF-015 também para o termo de pesquisador: quem é pesquisador e não aceitou a versão vigente do termo
// de pesquisador fica pendente; o termo da conta vem primeiro; conta comum nunca fica pendente do termo de
// pesquisador.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const pendente = (id) => `select coalesce(t.tipo || ' ' || t.versao, 'nada') from (select public.fn_termo_uso_pendente(${id}) id) p left join termos_de_uso t on t.id_termo = p.id`;

caso('Vinícius (pesquisador, aceite antigo): termo de pesquisador v2 pendente', await um(pendente(16)), 'upgrade_pesquisador v2-2026-10-03');
caso('Bruno (pesquisador em dia): nada pendente', await um(pendente(9)), 'nada');
caso('Marina (conta comum, termo da conta pendente): só o termo da conta', await um(pendente(21)), 'cadastro v2-2026-10-03');
caso('conta comum em dia nunca fica pendente do termo de pesquisador', await um(pendente(18)), 'nada');
{
  await db.exec('BEGIN');
  await db.exec("DELETE FROM usuario_termo WHERE id_usuario = 16 AND id_termo = (SELECT id_termo FROM termos_de_uso WHERE tipo = 'cadastro' AND ativo)");
  const primeiro = await um(pendente(16));
  await db.exec("INSERT INTO usuario_termo (id_usuario, id_termo) SELECT 16, id_termo FROM termos_de_uso WHERE tipo = 'cadastro' AND ativo");
  const segundo = await um(pendente(16));
  await db.exec("INSERT INTO usuario_termo (id_usuario, id_termo) SELECT 16, id_termo FROM termos_de_uso WHERE tipo = 'upgrade_pesquisador' AND ativo");
  const terceiro = await um(pendente(16));
  await db.exec('ROLLBACK');
  caso('com os dois pendentes, o termo da conta vem primeiro, depois o de pesquisador, depois nada', `${primeiro} > ${segundo} > ${terceiro}`, 'cadastro v2-2026-10-03 > upgrade_pesquisador v2-2026-10-03 > nada');
}
caso('no seed, só o Vinícius está pendente do termo de pesquisador', await um("select string_agg(id_usuario::text, ',') from perfil_pesquisador pp where (select t.tipo from termos_de_uso t where t.id_termo = public.fn_termo_uso_pendente(pp.id_usuario)) = 'upgrade_pesquisador'"), '16');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
