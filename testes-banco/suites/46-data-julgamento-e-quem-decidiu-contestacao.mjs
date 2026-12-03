// Data do julgamento e quem decidiu a contestação: julgar grava julgado_em junto com id_julgador, e
// decidir_contestacao grava id_julgador_contestacao. A ficha da denúncia mostra os dois.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0, falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0])[0];

const ADMIN = 1;
const MODERADOR = 3;

// Roda `comando` como app_nestjs com `u` logado, lê com `ler` ainda dentro da transação e desfaz tudo.
async function como(u, comando, ler) {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    await db.exec(comando);
    await db.exec('RESET ROLE');
    return (await db.query(ler)).rows[0];
  } finally {
    await db.exec('ROLLBACK');
  }
}

async function casos(prefixo) {
  const pendente = await um(`SELECT min(id_denuncia) FROM denuncia WHERE status = 'pendente' AND id_usuario <> ${MODERADOR}`);
  const julgada = await como(
    MODERADOR,
    `UPDATE denuncia SET status = 'improcedente', justificativa_moderacao = 'Não procede.' WHERE id_denuncia = ${pendente}`,
    `SELECT id_julgador, now() - julgado_em < interval '1 minute' AS agora FROM denuncia WHERE id_denuncia = ${pendente}`,
  );
  caso(`${prefixo}julgar grava quem julgou`, julgada.id_julgador, MODERADOR);
  caso(`${prefixo}julgar grava a data do julgamento`, julgada.agora, true);

  const contestada = await um(`SELECT id_denuncia FROM denuncia WHERE contestacao_status = 'pendente' LIMIT 1`);
  const dataAntes = await um(`SELECT julgado_em::text FROM denuncia WHERE id_denuncia = ${contestada}`);
  const decidida = await como(
    ADMIN,
    `SELECT public.decidir_contestacao(${contestada}, false, 'Mantida.')`,
    `SELECT id_julgador_contestacao, id_julgador, julgado_em::text AS data FROM denuncia WHERE id_denuncia = ${contestada}`,
  );
  caso(`${prefixo}decidir a contestação grava quem decidiu`, decidida.id_julgador_contestacao, ADMIN);
  caso(`${prefixo}decidir a contestação não troca quem julgou a denúncia`, decidida.id_julgador, MODERADOR);
  caso(`${prefixo}decidir a contestação não muda a data do julgamento`, decidida.data, dataAntes);

  const aceita = await como(
    ADMIN,
    `SELECT public.decidir_contestacao(${contestada}, true, 'Procede.')`,
    `SELECT status, id_julgador_contestacao, id_julgador FROM denuncia WHERE id_denuncia = ${contestada}`,
  );
  caso(`${prefixo}aceitar: a denúncia vira improcedente e guarda quem decidiu e quem julgou`, `${aceita.status} ${aceita.id_julgador_contestacao} ${aceita.id_julgador}`, `improcedente ${ADMIN} ${MODERADOR}`);
}

caso('seed: toda denúncia julgada tem a data do julgamento', await um(`SELECT count(*)::int FROM denuncia WHERE status IN ('resolvida', 'improcedente') AND julgado_em IS NULL`), 0);
caso('seed: nenhuma contestação foi feita antes do julgamento', await um(`SELECT count(*)::int FROM denuncia WHERE contestada_em < julgado_em`), 0);
caso('seed: a contestação recusada tem quem decidiu (Admin)', await um(`SELECT id_julgador_contestacao FROM denuncia WHERE contestacao_status = 'recusada'`), ADMIN);
await casos('');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
