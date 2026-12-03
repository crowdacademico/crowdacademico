// Banco de PRODUÇÃO: 01 a 06, o 07 só até o marcador [07-DEMONSTRACAO] (a parte de referência) e 08. Confere que nasce limpo
// (nenhuma conta, campanha ou dinheiro; sem as permissões das ferramentas de teste nem a leitura liberada de
// desenvolvimento), com tudo o que o sistema precisa (termos vigentes, parâmetros, papéis), e que o caminho de
// uma conta real funciona do zero: cadastro, primeiro admin, upgrade para pesquisador, campanha, envio e aprovação.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { EXTENSOES, RAIZ_SQL } from '../comum.mjs';

const ARQ = ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario'];
const db = new PGlite({ extensions: EXTENSOES });
await db.exec('CREATE SCHEMA extensions');
for (const f of ARQ) {
  const texto = fs.readFileSync(RAIZ_SQL + f + '.sql', 'utf8');
  const marcador = texto.indexOf('-- [07-DEMONSTRACAO]');
  // O bloco do marcador começa uma linha antes (a régua de ====).
  await db.exec(f === '07_seed_dados' ? texto.slice(0, texto.lastIndexOf('-- ====', marcador)) : texto);
}

let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const conta = (tabela) => um(`select count(*)::int from ${tabela}`);

// 1. Nasce limpo
for (const t of ['usuario', 'campanha', 'contribuicao', 'repasse', 'comentario', 'denuncia', 'perfil_pesquisador', 'notificacao', 'arquivo']) {
  caso(`sem dado de demonstração em ${t}`, await conta(t), 0);
}
caso('sem as permissões das ferramentas de teste', await um("select count(*)::int from permissao where nome in ('campanha_criar_para_outro','campanha_excluir_forcado','perfil_pesquisador_criar_para_outro')"), 0);
caso('papel "usuario" sem a leitura liberada de desenvolvimento', await um("select count(*)::int from papel_permissao pp join papel p using(id_papel) join permissao pe using(id_permissao) where p.codigo='usuario' and pe.nome in ('relatorio_visualizar','log_visualizar','score_visualizar')"), 0);
caso('nenhum parâmetro preso a uma conta', await um('select count(*)::int from configuracoes where id_usuario is not null'), 0);

// 2. Tem o que o sistema precisa
caso('um termo vigente da conta', await um("select count(*)::int from termos_de_uso where tipo='cadastro' and ativo"), 1);
caso('um termo vigente de pesquisador', await um("select count(*)::int from termos_de_uso where tipo='upgrade_pesquisador' and ativo"), 1);
caso('nenhuma versão antiga de termo', await um('select count(*)::int from termos_de_uso where not ativo'), 0);
caso('os 7 papéis', await um('select count(*)::int from papel'), 7);
caso('admin com toda permissão que existe', await um("select count(*)::int from permissao pe where not exists (select 1 from papel_permissao pp join papel p using(id_papel) where p.codigo='admin' and pp.id_permissao=pe.id_permissao)"), 0);
caso('parâmetros carregados (mais de 40)', (await conta('configuracoes')) > 40, true);
caso('áreas do conhecimento de nível 2', (await um('select count(*)::int from area_conhecimento where id_pai is not null')) > 50, true);
caso('tipos de link e motivos de denúncia', (await conta('tipo_link')) > 0 && (await conta('motivo_denuncia')) > 0, true);
caso('pontuação do score configurada', (await conta('score_config')) > 0 && (await conta('score_rotulo')) > 0, true);

// 3. Caminho de uma conta real, do zero
const como = async (u, sql) => {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    const r = await db.query(sql);
    await db.exec('COMMIT');
    return r.rows;
  } catch (e) {
    await db.exec('ROLLBACK');
    return 'ERRO ' + (e.code ?? e.message);
  }
};
// cadastro (o Nest grava a conta e chama atribuir_papel_padrao, 08)
await db.exec("INSERT INTO usuario (nome, email, senha_hash) VALUES ('Primeira Admin', 'admin@instituicao.br', 'hash'), ('Pesquisadora Real', 'pesq@instituicao.br', 'hash')");
await db.exec('SELECT public.atribuir_papel_padrao(1); SELECT public.atribuir_papel_padrao(2);');
caso('cadastro recebe o papel "usuario"', await um("select count(*)::int from usuario_papel join papel using(id_papel) where codigo='usuario'"), 2);
caso('conta nova tem o termo vigente pendente (vai aceitar no primeiro login)', (await um('select public.fn_termo_uso_pendente(1)')) !== null, true);
// primeiro admin: promovido por quem administra o banco, uma vez (passo documentado do deploy)
await db.exec("INSERT INTO usuario_papel (id_usuario, id_papel) SELECT 1, id_papel FROM papel WHERE codigo = 'admin'");
caso('primeiro admin promovido (tem a permissão de aprovar)', JSON.stringify(await como(1, "select public.tem_permissao('campanha_aprovar') p")), JSON.stringify([{ p: true }]));
// as ferramentas de teste não existem: a função recusa até para o admin
caso('admin não cria campanha "para outro" em produção (92018)', await como(1, "select public.criar_campanha_para_outro(2, (select min(id_area_conhecimento) from area_conhecimento where id_pai is not null), 't', null, 1000, null, null, null, null)"), 'ERRO 92018');
// pesquisadora: upgrade, campanha completa, envio e aprovação pelo admin
await db.exec("INSERT INTO perfil_pesquisador (id_usuario, cpf_criptografado, cpf_hash, tipo_vinculo, vinculo_institucional, titulo_academico, status_pesquisador) VALUES (2, 'cifrado-de-teste', 'hash-de-teste', 'institucional', 'Universidade', 'doutor', 'ativo')");
const area = await um('select min(id_area_conhecimento) from area_conhecimento where id_pai is not null');
const criada = await como(2, `INSERT INTO campanha (id_usuario, id_area_conhecimento, titulo, meta_financeira, data_inicio, data_fim) VALUES (2, ${area}, 'Primeira campanha real', 1000, now() + interval '2 days', now() + interval '32 days') RETURNING id_campanha, status`);
caso('pesquisadora cria a campanha (nasce rascunho)', Array.isArray(criada) ? criada[0].status : criada, 'rascunho');
const id = Array.isArray(criada) ? criada[0].id_campanha : 0;
await como(2, `INSERT INTO orcamento_campanha (id_campanha, categoria, valor) VALUES (${id}, 'Material', 1000)`);
await como(2, `INSERT INTO marco_cronograma (id_campanha, titulo, data_prevista) VALUES (${id}, 'M1', now() + interval '5 days'), (${id}, 'M2', now() + interval '10 days'), (${id}, 'M3', now() + interval '20 days')`);
caso('envia para aprovação', JSON.stringify(await como(2, `UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = ${id} RETURNING status`)), JSON.stringify([{ status: 'aguardando_aprovacao' }]));
caso('o admin aprova', JSON.stringify(await como(1, `UPDATE campanha SET status = 'ativo', aprovado_em = now(), id_admin = 1 WHERE id_campanha = ${id} RETURNING status`)), JSON.stringify([{ status: 'ativo' }]));
caso('a taxa da plataforma foi carimbada na aprovação', (await um(`select taxa_plataforma from campanha where id_campanha = ${id}`)) !== null, true);
caso('o score da pesquisadora foi calculado', (await um('select count(*)::int from score_pesquisador where id_usuario = 2')) > 0, true);
caso('em produção o envio de e-mail nasce ligado', await um("select valor from configuracoes where chave = 'tarefa_envio_email_ligada'"), 'true');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
