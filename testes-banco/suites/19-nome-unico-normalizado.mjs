// Nome único dos catálogos ignorando acentos, maiúsculas e espaços (01 [01-A-1] texto_normalizado, 02 [02-C-1]):
// tipo de link único no sistema, área única dentro da mesma área-mãe, motivo único dentro do mesmo tipo. Tudo
// como app_nestjs logado como admin (id 1), dentro de BEGIN ... ROLLBACK: nenhum caso enxerga o anterior.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;

function caso(nome, passou, detalhe) {
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', detalhe);
}

// Devolve 'OK' ou o nome do índice/constraint violado (o que o Nest usa para escolher a mensagem).
async function comoAdmin(sql) {
  await db.exec('BEGIN');
  try {
    await db.exec("SET LOCAL ROLE app_nestjs; SELECT set_config('app.id_usuario_atual', '1', true);");
    await db.exec(sql);
    return 'OK';
  } catch (e) {
    return e.code === '23505' ? `23505 ${e.constraint}` : `ERRO ${e.code ?? e.message}`;
  } finally {
    await db.exec('ROLLBACK');
  }
}

// Condição do Supabase (comum.mjs): unaccent no esquema `extensions`, sem USAGE para o app_nestjs. É ela que faz os
// casos abaixo (gravando como app_nestjs) pegarem uma texto_normalizado que só funcionaria como superusuário.
const cenario = (await db.query("SELECT (SELECT n.nspname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.proname = 'unaccent' LIMIT 1) AS esquema, has_schema_privilege('app_nestjs', 'extensions', 'USAGE') AS usage")).rows[0];
caso('cenário Supabase: unaccent em extensions, app_nestjs sem USAGE', cenario.esquema === 'extensions' && cenario.usage === false, JSON.stringify(cenario));

const normalizado = async (texto) => (await db.query('SELECT public.texto_normalizado($1) AS v', [texto])).rows[0].v;
caso('normaliza acento, maiúscula e espaços', (await normalizado('  São   PAULO ')) === 'sao paulo', await normalizado('  São   PAULO '));
caso('texto vazio continua vazio', (await normalizado('   ')) === '', JSON.stringify(await normalizado('   ')));

const nomeTipo = (await db.query('SELECT nome FROM tipo_link ORDER BY id_tipolink LIMIT 1')).rows[0].nome;
const novoTipo = (codigo, nome) =>
  `INSERT INTO tipo_link (codigo, nome, permite_perfil) VALUES ('${codigo}', '${nome}', TRUE)`;
let r = await comoAdmin(novoTipo('TESTE1', `  ${nomeTipo.toUpperCase()}  `));
caso(`tipo de link: "${nomeTipo}" em maiúsculas e com espaços é barrado`, r === '23505 uq_tipo_link_nome_normalizado', r);
r = await comoAdmin(novoTipo('TESTE2', 'Plataforma Nova'));
caso('tipo de link: nome novo passa', r === 'OK', r);
r = await comoAdmin(`UPDATE tipo_link SET nome = '${nomeTipo.toLowerCase()}' WHERE id_tipolink = (SELECT max(id_tipolink) FROM tipo_link)`);
caso('tipo de link: alterar para nome de outro é barrado', r === '23505 uq_tipo_link_nome_normalizado', r);

const filha = (await db.query('SELECT id_pai, nome FROM area_conhecimento WHERE id_pai IS NOT NULL ORDER BY id_area_conhecimento LIMIT 1')).rows[0];
const outraMae = (await db.query('SELECT id_area_conhecimento AS id FROM area_conhecimento WHERE id_pai IS NULL AND id_area_conhecimento <> $1 ORDER BY 1 LIMIT 1', [filha.id_pai])).rows[0].id;
const semAcento = filha.nome.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const novaArea = (codigo, nome, pai) =>
  `INSERT INTO area_conhecimento (codigo_cnpq, nome, id_pai) VALUES ('${codigo}', '${nome}', ${pai ?? 'NULL'})`;
r = await comoAdmin(novaArea('9.99.01.00-0', semAcento.toLowerCase(), filha.id_pai));
caso(`área: "${filha.nome}" sem acento sob a mesma mãe é barrada`, r === '23505 uq_area_conhecimento_nome_normalizado', r);
r = await comoAdmin(novaArea('9.99.02.00-0', filha.nome, outraMae));
caso('área: mesmo nome sob outra mãe passa', r === 'OK', r);
const raiz = (await db.query('SELECT nome FROM area_conhecimento WHERE id_pai IS NULL ORDER BY 1 LIMIT 1')).rows[0].nome;
r = await comoAdmin(novaArea('9.00.00.00-0', raiz.toUpperCase(), null));
caso('área: duas grandes áreas (sem mãe) com o mesmo nome são barradas', r === '23505 uq_area_conhecimento_nome_normalizado', r);

const motivo = (await db.query("SELECT descricao, tipo FROM motivo_denuncia ORDER BY id_motivo LIMIT 1")).rows[0];
const outroTipo = motivo.tipo === 'campanha' ? 'perfil' : 'campanha';
const novoMotivo = (descricao, tipo) => `INSERT INTO motivo_denuncia (descricao, tipo) VALUES ('${descricao}', '${tipo}')`;
r = await comoAdmin(novoMotivo(` ${motivo.descricao.toUpperCase()} `, motivo.tipo));
caso('motivo: mesma descrição no mesmo tipo é barrada', r === '23505 uq_motivo_denuncia_descricao_normalizada', r);
r = await comoAdmin(novoMotivo(motivo.descricao, outroTipo));
caso('motivo: mesma descrição no outro tipo passa', r === 'OK', r);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
if (falhou > 0) process.exitCode = 1;
