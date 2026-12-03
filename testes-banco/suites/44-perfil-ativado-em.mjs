// "Ativado em" do perfil de pesquisador: o upgrade grava a data sozinho, em qualquer caminho, e a
// coluna não aceita vazio. Antes, só o seed tinha a data e toda ficha de upgrade real mostrava "Ativado em -".
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};

// Conta sem perfil, fazendo o próprio upgrade como o Nest faz (sem informar a data).
const alvo = (await db.query('SELECT id_usuario FROM usuario WHERE id_usuario NOT IN (SELECT id_usuario FROM perfil_pesquisador) ORDER BY id_usuario DESC LIMIT 1')).rows[0].id_usuario;
await db.exec('BEGIN');
try {
  await db.exec('SET LOCAL ROLE app_nestjs');
  await db.query(`select set_config('app.id_usuario_atual','${alvo}',true)`);
  await db.exec(`INSERT INTO perfil_pesquisador (id_usuario, cpf_criptografado, cpf_hash, tipo_vinculo, titulo_academico)
                 VALUES (${alvo}, 'x', 'hash-teste-ativado-em', 'independente', 'mestre')`);
  await db.exec('RESET ROLE');
  const r = (await db.query(`SELECT ativado_em IS NOT NULL AS tem, now() - ativado_em < interval '1 minute' AS agora FROM perfil_pesquisador WHERE id_usuario = ${alvo}`)).rows[0];
  caso('o upgrade grava a data sozinho', r.tem, true);
  caso('a data é a do momento do upgrade', r.agora, true);
} finally {
  await db.exec('ROLLBACK');
}

await db.exec('BEGIN');
let erro = 'nenhum';
try {
  await db.exec(`UPDATE perfil_pesquisador SET ativado_em = NULL WHERE id_usuario = (SELECT min(id_usuario) FROM perfil_pesquisador)`);
} catch (e) {
  erro = e.code;
} finally {
  await db.exec('ROLLBACK');
}
caso('a data não pode ser apagada (23502)', erro, '23502');
caso('todo perfil do seed tem a data', (await db.query('SELECT count(*)::int n FROM perfil_pesquisador WHERE ativado_em IS NULL')).rows[0].n, 0);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
