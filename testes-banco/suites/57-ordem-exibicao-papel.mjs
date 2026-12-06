// papel.ordem_exibicao (01, [01-B]): a posição de cada papel nas listas, do maior cargo (1) para o menor. Nasce no
// seed na ordem de poder, não se repete, é sempre positiva e não muda quando o papel é renomeado.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

async function tentar(sql) {
  await db.exec('BEGIN');
  try {
    await db.exec(sql);
    return 'OK';
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}

const ordem = await db.query('SELECT codigo FROM papel ORDER BY ordem_exibicao');
caso(
  'seed na ordem de poder',
  ordem.rows.map((r) => r.codigo).join(','),
  'admin,moderador,revisor,suporte,curador,pesquisador,usuario',
);
caso('posição repetida é recusada', await tentar("INSERT INTO papel (nome, codigo, ordem_exibicao) VALUES ('teste', 'teste', 1)"), 'ERRO 23505');
caso('posição zero é recusada', await tentar("INSERT INTO papel (nome, codigo, ordem_exibicao) VALUES ('teste', 'teste', 0)"), 'ERRO 23514');
caso('papel sem posição é recusado', await tentar("INSERT INTO papel (nome, codigo) VALUES ('teste', 'teste')"), 'ERRO 23502');
caso(
  'papel novo entra na posição escrita, não no fim',
  await tentar(`UPDATE papel SET ordem_exibicao = ordem_exibicao + 100 WHERE ordem_exibicao >= 3;
                UPDATE papel SET ordem_exibicao = ordem_exibicao - 99 WHERE ordem_exibicao > 100;
                INSERT INTO papel (nome, codigo, ordem_exibicao) VALUES ('tesoureiro', 'tesoureiro', 3);
                DO $$ BEGIN
                  IF (SELECT string_agg(codigo, ',' ORDER BY ordem_exibicao) FROM papel)
                     <> 'admin,moderador,tesoureiro,revisor,suporte,curador,pesquisador,usuario' THEN
                    RAISE EXCEPTION 'ordem errada';
                  END IF;
                END $$;`),
  'OK',
);
caso(
  'renomear o papel não muda a posição',
  await tentar(`UPDATE papel SET nome = 'Administração' WHERE codigo = 'admin';
                DO $$ BEGIN
                  IF (SELECT ordem_exibicao FROM papel WHERE nome = 'Administração') <> 1 THEN RAISE EXCEPTION 'mudou'; END IF;
                END $$;`),
  'OK',
);
caso(
  'o app_nestjs não altera a posição (só nome e descrição)',
  await tentar(`SET LOCAL ROLE app_nestjs; UPDATE papel SET ordem_exibicao = 9 WHERE codigo = 'admin';`),
  'ERRO 42501',
);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
