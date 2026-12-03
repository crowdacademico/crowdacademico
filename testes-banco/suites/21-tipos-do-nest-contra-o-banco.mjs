// Confere o db.types.ts do Nest (escrito à mão) contra os tipos gerados do banco de verdade (01 a 08, via
// kysely-codegen, ver gerar-tipos-banco.mjs). Regenera o db.types.generated.ts a cada rodada.
// FALHA quando o manual tem coluna que não existe, tipo diferente do banco ou lista de enum diferente.
// AVISA (sem falhar) a nulidade: colunas com DEFAULT e sem NOT NULL (ex.: criado_em, ativo) o banco aceita
// nulo, e o manual declara "nunca nulo" porque a aplicação nunca grava nulo nelas.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ARQUIVO_GERADO, gerarTipos } from '../gerar-tipos-banco.mjs';

const SQL_TABELAS = fileURLToPath(new URL('../../arquivos_banco_dados/01_extensoes_enums_tabelas.sql', import.meta.url));
const MANUAL =fileURLToPath(new URL('../../nest/src/commons/database/db.types.ts', import.meta.url));

let ok = 0;
let falhou = 0;
function caso(nome, passou, detalhe = '') {
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', detalhe);
}

await gerarTipos();
const gerado = fs.readFileSync(ARQUIVO_GERADO, 'utf8').replace(/\r\n/g, '\n');
const manual = fs.readFileSync(MANUAL, 'utf8').replace(/\r\n/g, '\n');

// interface Nome { campo: tipo; } -> { Nome: { campo: 'tipo' } }. Ignora comentários.
function interfaces(texto) {
  const r = {};
  for (const m of texto.matchAll(/export interface (\w+) \{\n([\s\S]*?)\n\}/g)) {
    const campos = {};
    for (const linha of m[2].split('\n')) {
      const c = linha.match(/^\s+(\w+)\??:\s*(.+?);\s*(\/\/.*)?$/);
      if (c) campos[c[1]] = c[2].trim();
    }
    r[m[1]] = campos;
  }
  return r;
}

// Tipo base sem nulidade nem Generated/ColumnType, com os apelidos do gerado traduzidos.
function normalizar(tipo) {
  let t = tipo.replace(/\s+/g, '');
  while (/^Generated<(.+)>$/.test(t)) t = t.replace(/^Generated<(.+)>$/, '$1');
  const partes = t.split('|').filter((p) => p !== 'null');
  const nulo = partes.length !== t.split('|').length;
  const base = partes
    .map((p) => ({ Timestamp: 'Date', Numeric: 'string', Int8: 'string', Json: 'unknown', JsonValue: 'unknown' })[p] ?? p)
    .sort()
    .join('|');
  return { base, nulo };
}

const ig = interfaces(gerado);
const im = interfaces(manual);
const tabelasGeradas = ig.DB;
const tabelasManuais = im.DB;

// Enums: `export type X = "a" | "b"` no gerado; `export const LISTA = [...] as const` + `export type X =
// (typeof LISTA)[number]` no manual.
const enumsGerados = {};
for (const m of gerado.matchAll(/export type (\w+) = ((?:"[^"]*"\s*\|?\s*)+);/g))
  enumsGerados[m[1]] = [...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]).sort();
const listasManuais = {};
for (const m of manual.matchAll(/export const (\w+) = \[([\s\S]*?)\] as const/g))
  listasManuais[m[1]] = [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1]).sort();
// Coluna de texto com CHECK (col IN (...)) no 01: o gerador não enxerga o CHECK, então a lista do manual é
// conferida contra ele.
const checks = [...fs.readFileSync(SQL_TABELAS, 'utf8').matchAll(/CHECK \((\w+) IN \(([^)]*)\)\)/g)].map((m) =>
  [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1]).sort().join(','),
);
const aliasManuais = new Set();
for (const m of manual.matchAll(/export type (\w+) = \(typeof (\w+)\)\[number\]/g)) {
  const [, nome, lista] = m;
  aliasManuais.add(nome);
  const g = enumsGerados[nome];
  const l = listasManuais[lista];
  if (g) caso(`enum ${nome}`, JSON.stringify(g) === JSON.stringify(l), `banco: ${g.join(',')}`);
  else caso(`lista ${nome} (CHECK no 01)`, checks.includes(l.join(',')), l.join(','));
}

const avisosNulidade = [];
const semTipoManual = [];
for (const [tabela, interfaceGerada] of Object.entries(tabelasGeradas)) {
  const nomeManual = tabelasManuais[tabela];
  if (!nomeManual) {
    semTipoManual.push(tabela);
    continue;
  }
  const colunasBanco = ig[interfaceGerada];
  const colunasManual = im[nomeManual];
  const erros = [];
  for (const [coluna, tipoManual] of Object.entries(colunasManual)) {
    const tipoBanco = colunasBanco[coluna];
    if (!tipoBanco) {
      erros.push(`${coluna} não existe no banco`);
      continue;
    }
    const b = normalizar(tipoBanco);
    const m = normalizar(tipoManual);
    // Estreitamento aceito: texto do banco com CHECK vira lista no manual; JSON vira Record.
    const literais = m.base.split('|');
    const estreitaTexto =
      b.base === 'string' &&
      (aliasManuais.has(m.base) ||
        (literais.every((p) => /^'[^']*'$/.test(p)) &&
          checks.includes(literais.map((p) => p.slice(1, -1)).sort().join(','))));
    const estreitaJson = b.base === 'unknown' && /^Record</.test(m.base);
    if (b.base !== m.base && !estreitaTexto && !estreitaJson) erros.push(`${coluna}: banco ${b.base}, manual ${m.base}`);
    else if (b.nulo !== m.nulo) avisosNulidade.push(`${tabela}.${coluna} (banco ${b.nulo ? 'aceita' : 'não aceita'} nulo)`);
  }
  const faltando = Object.keys(colunasBanco).filter((c) => !(c in colunasManual));
  if (faltando.length) erros.push(`faltam no manual: ${faltando.join(', ')}`);
  caso(`tabela ${tabela}`, erros.length === 0, erros.join('; ') || `${Object.keys(colunasManual).length} colunas batem`);
}
for (const tabela of Object.keys(tabelasManuais))
  caso(`tabela ${tabela} existe no banco`, tabela in tabelasGeradas, tabela in tabelasGeradas ? '' : 'só existe no manual');

// As listas de valores do React (react/src/services/constant/type/enums-do-banco.gerado.ts) saem do arquivo gerado
// acima; o gerador do React tem um modo que só confere.
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('node', ['scripts/gerar-enums-do-banco.mjs', '--conferir'], {
    cwd: fileURLToPath(new URL('../../react/', import.meta.url)),
    encoding: 'utf8',
  });
  caso('listas de valores do React em dia com o banco (npm run gerar:enums)', r.status === 0, (r.stdout + r.stderr).trim());
}

console.log(`\nAviso, sem falha: ${semTipoManual.length} tabela(s) ainda sem tipo no manual (módulos não construídos): ${semTipoManual.join(', ')}`);
console.log(`Aviso, sem falha: ${avisosNulidade.length} coluna(s) com nulidade diferente:\n  ${avisosNulidade.join('\n  ')}`);
console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
