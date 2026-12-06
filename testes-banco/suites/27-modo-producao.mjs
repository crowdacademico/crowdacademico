// O banco como no dia do deploy (bloco "modo produção": sem a leitura liberada de desenvolvimento e sem as
// ferramentas de teste no admin), e o que cada papel consegue LER e FAZER. Fotografa o resultado (snapshot) e
// escreve a tabela papel × ação em resultados/modo-producao.md.
//
// Leitura: quantas linhas a pessoa enxerga (a RLS filtra linha, não dá erro). Ação: OK ou o código do erro. Tudo
// dentro de BEGIN ... ROLLBACK: nenhuma ação enxerga a anterior.
import fs from 'node:fs';
import { montarBancoDoDeploy, compararOuGravar } from '../comum.mjs';

const db = await montarBancoDoDeploy();

const PAPEIS = [
  ['admin', 1],
  ['moderador', 3],
  ['revisor', 4],
  ['suporte', 5],
  ['curador', 6],
  ['pesquisador', 8],
  ['conta comum', 18],
  ['sem login', null],
];
// Alvos: Rafael (22, conta comum) e Juliana (14, pesquisadora). Nenhum é um dos papéis acima. A pesquisadora da tabela
// é a Ana (8), dona de campanhas com apoio e repasse; a conta comum é a Fernanda (18), que apoia campanhas.
const COMUM = 22;
const PESQUISADORA = 14;

const LEITURAS = [
  ['contas (usuario)', 'SELECT count(*)::int n FROM usuario'],
  ['perfis de pesquisador', 'SELECT count(*)::int n FROM perfil_pesquisador'],
  ['sessões de outras contas', 'SELECT count(*)::int n FROM sessao WHERE id_usuario IS DISTINCT FROM public.id_usuario_atual()'],
  ['aceites do Termo de outras contas', 'SELECT count(*)::int n FROM usuario_termo WHERE id_usuario IS DISTINCT FROM public.id_usuario_atual()'],
  ['log de auditoria', 'SELECT count(*)::int n FROM log_auditoria'],
  ['contribuições', 'SELECT count(*)::int n FROM contribuicao'],
  ['auditoria financeira', 'SELECT count(*)::int n FROM auditoria_financeira'],
  ['repasses', 'SELECT count(*)::int n FROM repasse'],
  ['denúncias', 'SELECT count(*)::int n FROM denuncia'],
  ['histórico de rejeição', 'SELECT count(*)::int n FROM historico_rejeicao'],
  ['rascunhos de campanha de outros', "SELECT count(*)::int n FROM campanha WHERE status = 'rascunho' AND id_usuario IS DISTINCT FROM public.id_usuario_atual()"],
  ['parâmetros internos (não públicos)', 'SELECT count(*)::int n FROM configuracoes WHERE id_usuario IS NULL AND NOT publica'],
  ['métricas do Dashboard', 'SELECT count(*)::int n FROM public.contar_metricas_dashboard()'],
];

const agora = "now() + interval '1 day'";
const ACOES = [
  ['renomear papel', "UPDATE papel SET nome = nome || '' WHERE codigo = 'revisor'"],
  ['atribuir papel a outra conta', `INSERT INTO usuario_papel (id_usuario, id_papel) SELECT ${COMUM}, id_papel FROM papel WHERE codigo = 'curador'`],
  ['alterar parâmetro global', "UPDATE configuracoes SET valor = valor WHERE chave = 'limite_tentativas_login' AND id_usuario IS NULL"],
  ['criar área do conhecimento', "INSERT INTO area_conhecimento (codigo_cnpq, nome) VALUES ('9.99.00.00', 'Área Teste Produção')"],
  ['publicar rascunho de Termo', "INSERT INTO termos_de_uso (tipo, versao, conteudo, ativo) VALUES ('cadastro', 'v-prod', 'texto', FALSE)"],
  ['suspender conta de outra pessoa', `SELECT public.suspender_usuario(${COMUM}, ${agora}, 'teste')`],
  ['desbloquear login de outra pessoa', `SELECT public.liberar_bloqueio_login(${COMUM})`],
  ['excluir conta de outra pessoa', `SELECT public.excluir_conta_usuario(${COMUM})`],
  ['encerrar sessão de outra pessoa', `UPDATE sessao SET revogado_em = now() WHERE id_usuario = ${COMUM}`,
    `INSERT INTO sessao (id_usuario, refresh_token_hash, expira_em, origem) VALUES (${COMUM}, 'x', now() + interval '1 day', 'login')`],
  ['suspender pesquisador', `SELECT public.suspender_pesquisador(${PESQUISADORA}, ${agora}, 'teste')`],
  ['corrigir CPF de pesquisador', `SELECT public.corrigir_cpf_pesquisador(${PESQUISADORA}, 'x', 'hash-teste-producao')`],
  ['alterar perfil de outro pesquisador', `SELECT public.alterar_perfil_pesquisador_de_outro(${PESQUISADORA}, 'independente', NULL, 'doutor')`],
  // Comentário 4: autor Bruno (9), na campanha da Ana (8, a pesquisadora da tabela).
  ['ocultar comentário de outra pessoa (na campanha do pesquisador)', 'UPDATE comentario SET ativo = FALSE WHERE id_comentario = 4'],
  ['ocultar atualização de campanha', "UPDATE atualizacao_campanha SET ativo = FALSE, motivo_moderacao = 'teste' WHERE id_atualizacao = (SELECT min(id_atualizacao) FROM atualizacao_campanha)"],
  ['criar campanha para outro (Campo de Testes)', `SELECT public.criar_campanha_para_outro(${PESQUISADORA}, (SELECT min(id_area_conhecimento) FROM area_conhecimento WHERE id_pai IS NOT NULL), 'Teste', 'all-or-nothing', 1000, NULL, NULL, NULL, NULL)`],
  ['excluir campanha à força (Campo de Testes)', 'SELECT public.forcar_exclusao_campanha((SELECT min(id_campanha) FROM campanha))'],
];

// Roda `sql` como app_nestjs com `u` logado (null = sem login), dentro de BEGIN ... ROLLBACK.
async function comoPapel(u, sql, leitura, preparo) {
  await db.exec('BEGIN');
  let r;
  try {
    if (preparo) await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    if (u !== null) await db.query(`select set_config('app.id_usuario_atual','${u}',true)`);
    const x = await db.query(sql);
    await db.exec('SET CONSTRAINTS ALL IMMEDIATE');
    // Função chamada com SELECT: chegou ao fim, fez. UPDATE/INSERT com 0 linhas: a RLS filtrou, não fez nada.
    r = leitura ? String(x.rows[0]?.n ?? 0) : /^s*SELECT/i.test(sql) ? 'OK' : x.affectedRows ? 'OK' : 'sem efeito';
  } catch (e) {
    r = 'recusa ' + (e.code ?? String(e.message).slice(0, 30));
  }
  await db.exec('ROLLBACK').catch(() => {});
  return r;
}

const resultados = {};
const tabela = { leituras: [], acoes: [] };
for (const [grupo, lista, leitura] of [['leituras', LEITURAS, true], ['acoes', ACOES, false]]) {
  for (const [nome, sql, preparo] of lista) {
    const linha = [nome];
    for (const [papel, u] of PAPEIS) {
      const r = await comoPapel(u, sql, leitura, preparo);
      resultados[`${grupo} | ${nome} | ${papel}`] = r;
      linha.push(r);
    }
    tabela[grupo].push(linha);
  }
}

// Tabela para leitura humana.
const cabecalho = `| | ${PAPEIS.map(([p]) => p).join(' | ')} |\n|---|${PAPEIS.map(() => '---').join('|')}|`;
const md = `# Modo produção: o que cada papel lê e faz

Gerado por \`27-modo-producao.mjs\` em ${new Date().toLocaleString('pt-BR')}. Banco como no dia do deploy: sem a leitura
liberada de desenvolvimento e sem as ferramentas de teste no admin.

## Leituras (quantas linhas a pessoa enxerga)

${cabecalho}
${tabela.leituras.map((l) => `| ${l.join(' | ')} |`).join('\n')}

## Ações sobre dado de outra pessoa ("OK" = conseguiu; "sem efeito" = a regra de acesso escondeu a linha; "recusa" + código = o banco barrou)

${cabecalho}
${tabela.acoes.map((l) => `| ${l.join(' | ')} |`).join('\n')}
`;
fs.mkdirSync(new URL('../resultados/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../resultados/modo-producao.md', import.meta.url), md);

const { diferencas } = compararOuGravar('27-modo-producao', resultados);
for (const d of diferencas) console.log('✘', d);
const total = Object.keys(resultados).length;
console.log(`\n${total - diferencas.length} ok, ${diferencas.length} falha(s)`);
process.exit(diferencas.length ? 1 : 0);
