// Taxa mínima do repasse: a plataforma paga a tarifa do provedor pela transferência Pix ao pesquisador, então
// a taxa dela num repasse é a maior entre a percentual e taxa_minima_repasse (liquido_repasse, 05). Nunca prejuízo.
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

caso('repasse pequeno: 5% de R$ 10 (R$ 0,50) não paga a transferência, a taxa vira R$ 2,00', await um('SELECT public.liquido_repasse(10.00, 9.50)'), '8.00');
caso('repasse grande: 5% de R$ 1.000 já cobre, fica o percentual', await um('SELECT public.liquido_repasse(1000.00, 950.00)'), '950.00');
caso('nunca negativo', await um('SELECT public.liquido_repasse(1.00, 0.95)'), '0.00');
await db.exec('BEGIN');
await db.exec("UPDATE configuracoes SET valor = '0.00' WHERE chave = 'taxa_minima_repasse' AND id_usuario IS NULL");
caso('o mínimo vem de configuracoes (zerado: só o percentual)', await um('SELECT public.liquido_repasse(10.00, 9.50)'), '9.50');
await db.exec('ROLLBACK');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
