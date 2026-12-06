// Peças comuns das suítes novas (7 em diante): montar o banco em memória e executar um caso como um usuário.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Extensões que o 01 cria (pgcrypto, unaccent): toda suíte monta o banco com esta mesma lista.
export const EXTENSOES = { pgcrypto, unaccent };

export const RAIZ_SQL = fileURLToPath(new URL('../arquivos_banco_dados/', import.meta.url));
export const RAIZ_REPO = fileURLToPath(new URL('../', import.meta.url));
const ARQUIVOS = ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario'];

// Banco do zero a partir de 01 a 08. O esquema extensions vem antes, como no Supabase (o app_nestjs não tem
// USAGE nele): sem isso, uma função que chama unaccent passaria aqui e quebraria lá.
export async function montarBanco() {
  const db = new PGlite({ extensions: EXTENSOES });
  await db.exec('CREATE SCHEMA extensions');
  for (const f of ARQUIVOS) await db.exec(fs.readFileSync(RAIZ_SQL + f + '.sql', 'utf8'));
  return db;
}

// Parte do bloco "modo produção" do deploy: garante que o papel 'usuario' não tenha leitura do painel. As suítes de
// caracterização rodam com ele, para fotografar o banco como em produção.
export const SQL_REMOVER_LEITURA_DE_DESENVOLVIMENTO = `
  DELETE FROM papel_permissao
  WHERE id_papel = (SELECT id_papel FROM papel WHERE codigo = 'usuario')
    AND id_permissao IN (SELECT id_permissao FROM permissao WHERE nome IN (
      'relatorio_visualizar', 'usuario_visualizar_sensivel', 'perfil_pesquisador_visualizar_sensivel',
      'contribuicao_visualizar_sensivel', 'auditoria_financeira_visualizar', 'log_visualizar'))`;

// A outra metade do bloco "modo produção" do deploy: tira do admin as permissões que só servem às ferramentas do
// Campo de Testes (a trigger que dá permissão nova ao admin não devolve estas). `perfil_pesquisador_corrigir_cpf` e
// `perfil_pesquisador_alterar_de_outro` ficam: são funções reais de suporte.
export const SQL_REMOVER_FERRAMENTAS_DE_TESTE = `
  DELETE FROM papel_permissao
  WHERE id_papel = (SELECT id_papel FROM papel WHERE codigo = 'admin')
    AND id_permissao IN (SELECT id_permissao FROM permissao WHERE nome IN (
      'campanha_criar_para_outro', 'campanha_excluir_forcado', 'perfil_pesquisador_criar_para_outro'))`;

// O banco exatamente como no dia do deploy: as duas metades do bloco "modo produção".
export async function montarBancoDoDeploy() {
  const db = await montarBanco();
  await db.exec(SQL_REMOVER_LEITURA_DE_DESENVOLVIMENTO);
  await db.exec(SQL_REMOVER_FERRAMENTAS_DE_TESTE);
  return db;
}

export async function montarBancoDeProducao() {
  const db = await montarBanco();
  await db.exec(SQL_REMOVER_LEITURA_DE_DESENVOLVIMENTO);
  return db;
}

// Executa `preparo` (como postgres, com triggers desligadas se o SQL usar replica) e depois `comando` como
// `app_nestjs` com o usuário `u` na sessão (null = anônimo). Devolve 'OK linhas=N' ou 'ERRO <SQLSTATE>'.
// Tudo dentro de BEGIN ... ROLLBACK: nenhum caso enxerga o anterior.
export async function comoUsuario(db, u, comando, preparo = '') {
  await db.exec('BEGIN');
  let r;
  try {
    if (preparo) await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    if (u !== null) await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    const x = await db.query(comando);
    await db.exec('SET CONSTRAINTS ALL IMMEDIATE');
    r = 'OK linhas=' + (x.affectedRows ?? x.rows.length ?? 0);
  } catch (e) {
    r = 'ERRO ' + (e.code ?? String(e.message).slice(0, 40));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

export const replica = (sql) => `SET LOCAL session_replication_role = replica; ${sql}; SET LOCAL session_replication_role = origin;`;

// Snapshots: gravam o comportamento ATUAL como referência; a suíte compara. `--gravar` regrava.
export function compararOuGravar(nome, resultados) {
  const pasta = fileURLToPath(new URL('./snapshots/', import.meta.url));
  fs.mkdirSync(pasta, { recursive: true });
  const arquivo = pasta + nome + '.json';
  if (process.argv.includes('--gravar') || !fs.existsSync(arquivo)) {
    fs.writeFileSync(arquivo, JSON.stringify(resultados, null, 1));
    console.log(`snapshot gravado: snapshots/${nome}.json (${Object.keys(resultados).length} casos)`);
    return { diferencas: [], gravou: true };
  }
  const antigo = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const diferencas = [];
  for (const chave of new Set([...Object.keys(antigo), ...Object.keys(resultados)])) {
    if (antigo[chave] !== resultados[chave]) diferencas.push(`${chave}: era ${antigo[chave] ?? '(ausente)'}, agora ${resultados[chave] ?? '(ausente)'}`);
  }
  return { diferencas, gravou: false };
}

// Formato de saída que o executor entende.
export function resumo(total, falhas) {
  console.log(`${total - falhas} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
}
