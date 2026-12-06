// Coluna com valor padrão (data de agora, sim/não, zero) não aceita vazio: o padrão só vale quando ninguém informa
// nada, e um NULL mandado por engano ficaria gravado em silêncio. A única exceção é contribuicao.token_sessao: a
// chave do doador anônimo pode ser apagada no futuro sem apagar a doação.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const EXCECOES = ['contribuicao.token_sessao'];

const { rows } = await db.query(`
  SELECT c.table_name || '.' || c.column_name AS coluna
  FROM information_schema.columns c
  JOIN information_schema.tables t USING (table_schema, table_name)
  WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    AND c.is_nullable = 'YES' AND c.column_default IS NOT NULL
  ORDER BY 1`);
const sobras = rows.map((r) => r.coluna).filter((c) => !EXCECOES.includes(c));
caso('nenhuma coluna com padrão aceita vazio (fora a exceção)', sobras.join(', ') || 'nenhuma', 'nenhuma');
for (const e of EXCECOES) caso(`${e} continua aceitando vazio`, rows.some((r) => r.coluna === e) ? 'sim' : 'não', 'sim');

// Na prática: mandar NULL de propósito é recusado (23502), e não informar nada usa o padrão.
async function tentar(sql) {
  await db.exec('BEGIN');
  let r;
  try {
    r = String((await db.query(sql)).rows[0]?.v ?? 'OK');
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 60));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}
caso('tipo_link com ativo = NULL', await tentar("INSERT INTO tipo_link (codigo, nome, ativo) VALUES ('tv', 'Teste vazio', NULL)"), 'ERRO 23502');
caso('tipo_link sem informar ativo usa o padrão', await tentar("INSERT INTO tipo_link (codigo, nome) VALUES ('tp', 'Teste padrão') RETURNING ativo::text AS v"), 'true');
caso('campanha: valor arrecadado = NULL', await tentar('UPDATE campanha SET valor_bruto_arrecadado = NULL WHERE id_campanha = (SELECT min(id_campanha) FROM campanha)'), 'ERRO 23502');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
