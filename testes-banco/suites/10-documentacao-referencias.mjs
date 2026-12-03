// Confere se o que a documentação cita ainda existe: caminhos de arquivo, identificadores SQL, rotas da API e
// scripts npm, nos documentos de referência da raiz, nos tutoriais e nos READMEs das pastas de teste.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ_REPO, RAIZ_SQL, resumo } from '../comum.mjs';

const lerLF = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const DOCS = [
  ...fs.readdirSync(RAIZ_REPO).filter((f) => /^(DOCUMENTACAO_[A-Z]+|README|MATRIZ-RASTREABILIDADE-RF|\.Tutorial-[a-z-]+)\.md$/.test(f)),
  'testes-banco/README.md', 'testes-e2e/README.md',
];
// índice do que o git guarda ou vai guardar (caminho relativo com "/"), com as pastas de cada arquivo
const listados = execSync('git ls-files --cached --others --exclude-standard', { cwd: RAIZ_REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\n').filter(Boolean).filter((f) => fs.existsSync(RAIZ_REPO + f));
const arquivos = [...new Set(listados.flatMap((f) => [f, ...f.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/') + '/')]))];
const existe = (ref) => arquivos.some((a) => a === ref || a.endsWith('/' + ref) || a.endsWith('/' + ref + '/'));

// Referências que ficam de propósito: exemplos, nomes históricos em texto que explica uma migração e arquivos de
// bibliotecas. Uma referência nova quebrada
// NÃO é permitida por aqui: para liberar, escreva a razão.
const PERMITIDOS = new Map([
  ['db.types.generated.ts', 'arquivo que o npm run db:codegen geraria; o texto explica a alternativa'],
  ['swagger.decorators.ts', 'exemplo de alternativa descartada'], ['.dto.ts', 'padrão de nome de plugin, citado como exemplo'],
  ['usuario-create.dto.ts', 'exemplo de nome fora do padrão do projeto'], ['.request-create.ts', 'sufixo de nome'], ['.response-suspend.ts', 'sufixo de nome'],
  ['campanha.request-aprovar.ts', 'exemplo hipotético'], ['RBAC-pontos-discutidos.md', 'documento consolidado no anexo'], ['PLANO_AUTENTICACAO_PROPRIA.md', 'documento consolidado no anexo'],
  ['AuthContext.tsx', 'histórico do seed'], ['05_grants.sql', 'nome antigo, texto de histórico'], ['remove.ts', 'sufixo de nome'], ['.api.ts', 'sufixo de nome'], ['api.ts', 'sufixo de nome'],
  ['1-base.css', 'história da separação dos arquivos de CSS'], ['alterar-usuario.tsx', 'página antiga, explicada como migrada'], ['cartao-formulario.tsx', 'componente removido (CRUD virou modal), citado como história'], ['painel-papeis-usuario.tsx', 'arquivo removido (voltou para o modal), citado como história'], ['painel-links-academicos.tsx', 'arquivo removido (voltou para o modal), citado como história'], ['lib.d.ts', 'biblioteca'],
  ['.fake-gateway.json', 'gerado pelo Nest em desenvolvimento, fora do git'], ['nest/.fake-gateway.json', 'gerado pelo Nest em desenvolvimento, fora do git'],
  ['ultimo-resultado-banco.md', 'gerado pelo npm test, fora do git'], ['modo-producao.md', 'gerado pela suíte 27, fora do git'],
  ['resultados/relatorio-AAAA-MM-DD_HHMM.md', 'padrão de nome do relatório'], ['kysely/dist/util/type-utils.d.ts', 'biblioteca'], ['cls.service.d.ts', 'biblioteca'], ['src/app.module.ts', 'tutorial de projeto novo'], ['src/app.service.ts', 'tutorial de projeto novo'],
  ['src/app.controller.ts', 'tutorial de projeto novo'],
  ['idx_seguir_pesquisador_usuario', 'índice removido, citado como exemplo de lógica'], ['idx_snake_case', 'exemplo de convenção de nome'],
  ['GET /rota-inexistente', 'exemplo de 404'], ['PATCH /usuario/5', 'exemplo de requisição'], ['GET /rest/resources', 'módulo removido, citado como história'], ['POST /campanhas/:id/aprovar', 'exemplo de nome de permissão'],
]);
const liberado = (item) => [...PERMITIDOS.keys()].some((k) => item === k || item.endsWith(': ' + k));

let total = 0;
let falhas = 0;
function caso(nome, todos) {
  const problemas = todos.filter((p) => !liberado(p));
  total++;
  const ok = problemas.length === 0;
  if (!ok) falhas++;
  console.log(ok ? '✔' : '✘', nome, ok ? '' : `(${problemas.length})`);
  for (const p of problemas.slice(0, 40)) console.log('    ', p);
  if (problemas.length > 40) console.log(`     ... +${problemas.length - 40}`);
}

// 1) caminhos de arquivo citados entre crases
{
  const problemas = new Set();
  for (const doc of DOCS) {
    const texto = lerLF(RAIZ_REPO + doc);
    for (const m of texto.matchAll(/`([\w.\-/[\]]+\.(?:sql|ts|tsx|mjs|cjs|json|css|md))`/g)) {
      const ref = m[1].replace(/^\.\//, '');
      if (/^(nest|react)\/(dist)/.test(ref) || ref.includes('[') || /^\.\./.test(ref)) continue;
      if (!existe(ref) && !existe(ref.replace(/^(nest|react)\//, ''))) problemas.add(`${doc}: ${ref}`);
    }
  }
  caso('caminhos de arquivo citados existem', [...problemas]);
}

// 2) identificadores SQL citados existem nos .sql
{
  const sql = fs.readdirSync(RAIZ_SQL).filter((f) => f.endsWith('.sql')).map((f) => lerLF(RAIZ_SQL + f)).join('\n');
  const problemas = new Set();
  for (const doc of DOCS) {
    const texto = lerLF(RAIZ_REPO + doc);
    for (const m of texto.matchAll(/`((?:fn|trg|pol|idx|CK|UK|FK|PK|EX)_[A-Za-z0-9_]+)(?:\([^`]*\))?`/g)) {
      if (!sql.includes(m[1])) problemas.add(`${doc}: ${m[1]}`);
    }
  }
  caso('identificadores SQL citados (fn_, trg_, pol_, idx_, CK_, UK_...) existem', [...problemas]);
}

// 3) rotas citadas existem nos controllers do Nest
{
  const reais = new Set();
  const norm = (r) => r.replace(/\/+/g, '/').replace(/:[A-Za-z0-9_]+/g, ':p').replace(/\/$/, '') || '/';
  (function varre(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) varre(p);
      else if (/controller.*\.ts$/.test(e.name)) {
        const t = lerLF(p);
        const base = (t.match(/@Controller\(\s*'([^']*)'/) ?? [])[1] ?? '';
        for (const m of t.matchAll(/@(Get|Post|Patch|Put|Delete)\(\s*(?:'([^']*)')?\s*\)/g)) reais.add(`${m[1].toUpperCase()} ${norm('/' + base + '/' + (m[2] ?? ''))}`);
      }
    }
  })(RAIZ_REPO + 'nest/src');
  reais.add('GET /'); // health
  const problemas = new Set();
  for (const doc of DOCS) {
    for (const m of lerLF(RAIZ_REPO + doc).matchAll(/\b(GET|POST|PATCH|PUT|DELETE) (\/[A-Za-z0-9\-_/:.]*)/g)) {
      const r = norm(m[2].replace(/[.,;:]+$/, ''));
      if (!reais.has(`${m[1]} ${r}`)) problemas.add(`${doc}: ${m[1]} ${m[2]}`);
    }
  }
  caso('rotas citadas (GET /x, POST /y...) existem nos controllers', [...problemas]);
}

// 4) scripts npm citados existem no package.json certo
{
  const scripts = new Set();
  for (const pkg of ['nest/package.json', 'react/package.json', 'testes-banco/package.json', 'testes-e2e/package.json']) {
    const f = RAIZ_REPO + pkg;
    if (fs.existsSync(f)) for (const k of Object.keys(JSON.parse(fs.readFileSync(f, 'utf8')).scripts ?? {})) scripts.add(k);
  }
  const PADRAO_NPM = new Set(['install', 'ci', 'test', 'start', 'init', 'i']);
  const problemas = new Set();
  for (const doc of DOCS) {
    for (const m of lerLF(RAIZ_REPO + doc).matchAll(/npm run ([A-Za-z0-9:_-]+)/g)) {
      if (!scripts.has(m[1]) && !PADRAO_NPM.has(m[1])) problemas.add(`${doc}: npm run ${m[1]}`);
    }
  }
  caso('scripts "npm run X" citados existem', [...problemas]);
}

// 5) toda rota real do Nest aparece no inventário da seção 13 de DOCUMENTACAO_BACKEND.md (e com o AUTH/pub certo)
{
  const doc = lerLF(RAIZ_REPO + 'DOCUMENTACAO_BACKEND.md');
  const normR = (r) => r.replace(/\/+/g, '/').replace(/:[A-Za-z0-9_]+/g, ':p').replace(/\/$/, '') || '/';
  const secao = doc.slice(doc.indexOf('## 13. Inventário de rotas HTTP'));
  const tabela = new Map();
  for (const l of secao.split('\n').filter((x) => /^\| (AUTH|pub) \|/.test(x))) {
    const [, flag, metodos, rotas] = l.split('|').map((x) => x.trim());
    for (const m of metodos.split('·').map((x) => x.trim())) {
      for (const r of [...rotas.matchAll(/`([^`]+)`/g)].map((x) => x[1])) tabela.set(m + ' ' + normR(r), flag);
    }
  }
  const problemas = [];
  (function varre(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) varre(p);
      else if (/controller.*\.ts$/.test(e.name)) {
        const t = lerLF(p);
        const base = (t.match(/@Controller\(\s*'([^']*)'/) ?? [])[1] ?? '';
        for (const m of t.matchAll(/@(Get|Post|Patch|Put|Delete)\(\s*(?:'([^']*)')?\s*\)/g)) {
          // Login é o padrão (AuthGuardRequireAuth global); `pub` é a rota com @Publico() entre os seus decoradores.
          const linhas = t.slice(m.index).split('\n');
          let k = 1;
          while (k < linhas.length && /^\s*(@|\/\/)/.test(linhas[k])) k++;
          const auth = linhas.slice(0, k).some((l) => /@Publico\(\)/.test(l)) ? 'pub' : 'AUTH';
          const chave = m[1].toUpperCase() + ' ' + normR('/' + base + '/' + (m[2] ?? ''));
          if (!tabela.has(chave)) problemas.push(chave + ' (' + e.name + ') não está no inventário');
          else if (tabela.get(chave) !== auth) problemas.push(chave + ': inventário diz ' + tabela.get(chave) + ', o código é ' + auth);
        }
      }
    }
  })(RAIZ_REPO + 'nest/src');
  // a linha "suspender · .../revogar-suspensao" usa reticências, que o leitor acima não expande
  caso('inventário de rotas (seção 13) cobre toda rota real, com AUTH/pub certo', problemas.filter((p) => !p.includes('revogar-suspensao')));
}

// 6) nada do que vai ao git cita uma pasta que só existe nesta máquina (pasta da raiz sem nenhum arquivo no índice)
{
  const daMaquina = fs.readdirSync(RAIZ_REPO, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules' && !arquivos.includes(e.name + '/'))
    .map((e) => e.name);
  const problemas = [];
  for (const f of listados.filter((x) => /\.(md|ts|tsx|mjs|cjs|js|css|sql|json|yml|example)$/.test(x) && !x.endsWith('package-lock.json'))) {
    const linhas = lerLF(RAIZ_REPO + f).split('\n');
    for (const nome of daMaquina) {
      const citacao = new RegExp('(\\b' + nome + '[/\\\\]|pasta `?' + nome + '\\b)', 'i');
      linhas.forEach((l, i) => { if (citacao.test(l)) problemas.push(`${f}:${i + 1}: ${nome}`); });
    }
  }
  caso('nada do que vai ao git cita pasta que só existe nesta máquina', problemas);
}

// O plugin do Swagger só lê como DTO o arquivo cujo nome termina num dos sufixos de nest-cli.json. Um DTO com
// sufixo novo fica fora sem erro nenhum: a rota aparece em /api, mas sem os campos.
{
  const sufixos = JSON.parse(lerLF(path.join(RAIZ_REPO, 'nest/nest-cli.json'))).compilerOptions.plugins
    .find((p) => p.name === '@nestjs/swagger/plugin').options.dtoFileNameSuffix;
  const dtos = arquivos.filter((a) => a.startsWith('nest/src/') && /\/dto\/(?!converter\/).*\.ts$/.test(a));
  caso('todo DTO do Nest tem sufixo reconhecido pelo Swagger (nest-cli.json)', dtos.filter((a) => !sufixos.some((s) => a.endsWith(s))).map((a) => 'fora da lista: ' + a));
}

resumo(total, falhas);
