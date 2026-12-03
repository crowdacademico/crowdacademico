// Confere convenções do projeto e se a documentação bate com o banco montado de verdade.
// Nada aqui muda dado: só lê o catálogo do banco em memória e os arquivos do repositório.
import fs from 'node:fs';
import { montarBanco, RAIZ_REPO, RAIZ_SQL, resumo } from '../comum.mjs';

const db = await montarBanco();
const q = async (s) => (await db.query(s)).rows;
const lerLF = (caminho) => fs.readFileSync(caminho, 'utf8').replace(/\r\n/g, '\n');
let total = 0;
let falhas = 0;
function caso(nome, problemas) {
  total++;
  const ok = problemas.length === 0;
  if (!ok) falhas++;
  console.log(ok ? '✔' : '✘', nome, ok ? '' : '| ' + problemas.slice(0, 6).join(' ; ') + (problemas.length > 6 ? ` (+${problemas.length - 6})` : ''));
}

// 1) Convenção das policies: tem_permissao() e id_usuario_atual() sempre dentro de (SELECT ...).
{
  const problemas = [];
  lerLF(RAIZ_SQL + '04_rls_policies.sql').split('\n').forEach((linha, i) => {
    if (/^\s*--/.test(linha)) return;
    for (const m of linha.matchAll(/(.{0,8})public\.(tem_permissao|id_usuario_atual)\(/g)) {
      if (!m[1].endsWith('(SELECT ')) problemas.push(`04 linha ${i + 1}: ${m[2]} fora de (SELECT ...)`);
    }
  });
  caso('policies: tem_permissao/id_usuario_atual sempre dentro de (SELECT ...)', problemas);
}

// 2) Toda função SECURITY DEFINER fixa o search_path (sem isso, dá para sequestrar a função com um schema falso).
{
  const r = await q(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))`);
  caso('funções SECURITY DEFINER com search_path fixo', r.map((x) => x.proname));
}

// 3) Toda tabela do schema public tem RLS ativa e forçada.
{
  // log_auditoria só tem ENABLE de propósito: quem grava nela são funções SECURITY DEFINER (donas: postgres) e não
  // existe policy de INSERT; com FORCE, o dono também ficaria sujeito à RLS e o próprio log deixaria de gravar.
  const r = await q(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'log_auditoria' and not (c.relrowsecurity and c.relforcerowsecurity)`);
  const log = (await q(`select relrowsecurity, relforcerowsecurity from pg_class where relname = 'log_auditoria'`))[0];
  const problemas = r.map((x) => x.relname);
  if (!log.relrowsecurity) problemas.push('log_auditoria sem RLS ativa');
  if (log.relforcerowsecurity) problemas.push('log_auditoria com FORCE: o log deixaria de gravar');
  caso('todas as tabelas com RLS ativa e forçada (exceção documentada: log_auditoria só ativa)', problemas);
}

// 4) Todo ERRCODE usado no SQL está na tabela de DOCUMENTACAO_ERRCODE.md, e vice-versa.
const codigosSql = new Set();
for (const f of fs.readdirSync(RAIZ_SQL).filter((x) => /^0[1-8].*\.sql$/.test(x))) {
  for (const m of lerLF(RAIZ_SQL + f).matchAll(/ERRCODE\s*=\s*'(\d{5})'/g)) codigosSql.add(m[1]);
  // códigos que moram numa tabela VALUES (fn_campanha_erro_congelamento): aparecem só entre aspas, sem "ERRCODE ="
  for (const m of lerLF(RAIZ_SQL + f).matchAll(/'(9[0-3]\d{3})'/g)) codigosSql.add(m[1]);
}
const codigosDoc = new Set([...lerLF(RAIZ_REPO + 'DOCUMENTACAO_ERRCODE.md').matchAll(/^\|\s*(9\d{4})\s*\|/gm)].map((m) => m[1]));
caso('ERRCODE: usados no SQL e documentados são os mesmos', [
  ...[...codigosSql].filter((c) => !codigosDoc.has(c)).map((c) => `${c} está no SQL e falta na documentação`),
  ...[...codigosDoc].filter((c) => !codigosSql.has(c)).map((c) => `${c} está na documentação e não no SQL`),
]);

// 5) A linha de contagem de DOCUMENTACAO_BD.md bate com o banco montado.
{
  const linha = lerLF(RAIZ_REPO + 'DOCUMENTACAO_BD.md').split('\n').find((l) => l.includes('**Contagem do inventário**')) ?? '';
  const doc = (rotulo) => Number((linha.match(new RegExp(`\\*\\*(\\d+) ${rotulo}`)) ?? [])[1]);
  const real = {
    tabelas: (await q(`select count(*)::int n from pg_tables where schemaname = 'public'`))[0].n,
    policies: (await q(`select count(*)::int n from pg_policies`))[0].n,
    triggers: (await q(`select count(*)::int n from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace ns on ns.oid = c.relnamespace where not t.tgisinternal and ns.nspname = 'public'`))[0].n,
    funções: (await q(`select count(*)::int n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`))[0].n,
    índices: (lerLF(RAIZ_SQL + '02_indices.sql').match(/^CREATE (UNIQUE )?INDEX/gm) ?? []).length,
    códigos: codigosSql.size,
  };
  caso('DOCUMENTACAO_BD.md: contagens batem com o banco', Object.entries(real).filter(([k, v]) => doc(k === 'códigos' ? 'códigos' : k) !== v).map(([k, v]) => `${k}: documentação diz ${doc(k)}, o banco tem ${v}`));
}

// 6) Convenção do projeto: nenhum travessão longo nos SQL e nos documentos técnicos.
{
  const problemas = [];
  const arquivos = [
    ...fs.readdirSync(RAIZ_SQL).filter((x) => x.endsWith('.sql')).map((x) => RAIZ_SQL + x),
    ...fs.readdirSync(RAIZ_REPO).filter((x) => /^(DOCUMENTACAO_.*|README|PROXIMOS_.*|MATRIZ.*|HISTORICO_.*)\.md$/.test(x)).map((x) => RAIZ_REPO + x),
  ];
  for (const a of arquivos) if (lerLF(a).includes('—')) problemas.push(a.replace(RAIZ_REPO, ''));
  caso('sem travessão longo nos SQL e nos documentos técnicos', problemas);
}

resumo(total, falhas);
