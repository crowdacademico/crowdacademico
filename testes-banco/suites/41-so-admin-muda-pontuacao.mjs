// Pontuação: só o admin muda pesos e faixas (score_editar); o revisor continua vendo tudo
// (a pontuação é pública). A RLS barra sem erro: o UPDATE do revisor afeta 0 linhas, e o Nest acusa a falta de permissão.
import { montarBanco, comoUsuario } from '../comum.mjs';

const ADMIN = 1;
const REVISOR = 4;
const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const temPermissao = (u, p) =>
  um(`select exists (select 1 from usuario_papel up join papel_permissao pp on pp.id_papel = up.id_papel
      join permissao pm on pm.id_permissao = pp.id_permissao where up.id_usuario = ${u} and pm.nome = '${p}')`);

const MUDAR_PESO = 'UPDATE score_config SET peso = peso WHERE id_score_config = (SELECT min(id_score_config) FROM score_config)';
const MUDAR_FAIXA = 'UPDATE score_rotulo SET rotulo = rotulo WHERE id_rotulo = (SELECT min(id_rotulo) FROM score_rotulo)';

caso('revisor não tem score_editar', await temPermissao(REVISOR, 'score_editar'), false);
caso('admin tem score_editar', await temPermissao(ADMIN, 'score_editar'), true);
caso('revisor muda peso: barrado (0 linhas)', await comoUsuario(db, REVISOR, MUDAR_PESO), 'OK linhas=0');
caso('revisor muda faixa: barrado (0 linhas)', await comoUsuario(db, REVISOR, MUDAR_FAIXA), 'OK linhas=0');
caso('admin muda peso: grava', await comoUsuario(db, ADMIN, MUDAR_PESO), 'OK linhas=1');
caso('admin muda faixa: grava', await comoUsuario(db, ADMIN, MUDAR_FAIXA), 'OK linhas=1');
// Divide por quantas linhas o revisor enxerga: zero linhas viraria erro de divisão por zero.
caso('revisor lê os pesos', (await comoUsuario(db, REVISOR, 'SELECT 1 / (SELECT count(*) FROM score_config)::int')).startsWith('OK'), true);
caso('revisor lê as faixas', (await comoUsuario(db, REVISOR, 'SELECT 1 / (SELECT count(*) FROM score_rotulo)::int')).startsWith('OK'), true);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
