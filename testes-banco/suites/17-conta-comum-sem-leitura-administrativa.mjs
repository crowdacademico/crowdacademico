// Contas comuns NÃO leem dados administrativos, nem em desenvolvimento, e ninguém sem permissão ALTERA nada.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;

async function comoConta(idUsuario, sql) {
  await db.exec('BEGIN');
  try {
    await db.exec(`SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '${idUsuario}', true);`);
    const r = await db.query(sql);
    return { valor: r.rows.length && r.fields.length ? Object.values(r.rows[0])[0] : null, alteradas: r.affectedRows ?? 0 };
  } catch (e) {
    return { erro: e.code ?? e.message };
  } finally {
    await db.exec('ROLLBACK');
  }
}

function caso(nome, passou, detalhe) {
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', detalhe);
}

// Uma conta de cada tipo, sem permissão de leitura administrativa própria.
const CONTAS = { pesquisadora_ana: 12, moderador: 3, suporte: 5, usuario_comum: 23 };
const total = Number((await db.query('SELECT count(*) n FROM usuario')).rows[0].n);

for (const [nome, id] of Object.entries(CONTAS)) {
  const usuarios = await comoConta(id, 'SELECT count(*) FROM usuario');
  caso(`${nome} lê todos os usuários`, Number(usuarios.valor) === total, JSON.stringify(usuarios));
  const metricas = await comoConta(id, 'SELECT total_usuarios FROM contar_metricas_dashboard()');
  caso(`${nome} NÃO lê as métricas do painel`, Boolean(metricas.erro), JSON.stringify(metricas));
  // O Suporte e o Moderador leem os papéis de todos (atendimento, [04-D-4b]); as outras contas, só os próprios.
  const papeis = await comoConta(id, 'SELECT count(DISTINCT id_usuario) FROM usuario_papel');
  if (nome === 'suporte' || nome === 'moderador') {
    caso(`${nome} lê os papéis de todos (atendimento)`, Number(papeis.valor) > 1, JSON.stringify(papeis));
  } else {
    caso(`${nome} lê só os próprios papéis`, Number(papeis.valor) <= 1, JSON.stringify(papeis));
  }
  const internos = await comoConta(id, 'SELECT count(*) FROM configuracoes WHERE id_usuario IS NULL AND publica = FALSE');
  caso(`${nome} NÃO lê os parâmetros não públicos`, Number(internos.valor) === 0 || Boolean(internos.erro), JSON.stringify(internos));
  const parametro = await comoConta(id, "UPDATE configuracoes SET valor = valor WHERE chave = 'limite_tentativas_login' AND id_usuario IS NULL");
  caso(`${nome} NÃO altera parâmetro`, parametro.alteradas === 0 || Boolean(parametro.erro), JSON.stringify(parametro));
  const papel = await comoConta(id, "UPDATE papel SET nome = nome WHERE codigo = 'admin'");
  caso(`${nome} NÃO renomeia papel`, papel.alteradas === 0 || Boolean(papel.erro), JSON.stringify(papel));
  const virarAdmin = await comoConta(id, `INSERT INTO usuario_papel (id_usuario, id_papel) VALUES (${id}, (SELECT id_papel FROM papel WHERE codigo = 'admin'))`);
  caso(`${nome} NÃO se dá o papel admin`, Boolean(virarAdmin.erro), JSON.stringify(virarAdmin));
}

console.log(`\n${ok} ok, ${falhou} falha(s)`);
if (falhou > 0) process.exitCode = 1;
