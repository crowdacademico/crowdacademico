// Roda todas as suítes numeradas de suites/, mostra um resumo e GRAVA o resultado em resultados/*.md
// (para avaliar depois sem precisar rodar de novo).
//
// Uso: npm test                        banco montado com 01 a 08
//      npm run test:gravar-snapshots   regrava snapshots/*.json (só depois de revisar cada diferença)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('.', import.meta.url));
const gravar = process.argv.includes('--gravar');
const pastaSuites = pasta + 'suites/';
const suites = fs.readdirSync(pastaSuites).filter((f) => /^\d+-.*\.mjs$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));

const inicio = Date.now();
let falhas = 0;
const linhas = [];
const detalhes = [];
for (const suite of suites) {
  const t0 = Date.now();
  const r = spawnSync('node', [pastaSuites + suite, ...(gravar ? ['--gravar'] : [])], { cwd: pasta, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const saida = ((r.stdout ?? '') + (r.stderr ?? '')).split('\n').filter((l) => !/Assertion failed|UV_HANDLE_CLOSING/.test(l)).join('\n');
  const resumo = saida.match(/(\d+) (?:ok|passaram),? (\d+) (?:falha\(s\)|falharam)/);
  const ok = r.status === 0 && resumo && Number(resumo[2]) === 0;
  if (!ok) {
    falhas++;
    const relevantes = saida.split('\n').filter((l) => /✘|erro|error|diferen/i.test(l) || /^\s{2,}\S+\|/.test(l)).slice(0, 25);
    detalhes.push(`### ${suite}\n\n\`\`\`text\n${relevantes.join('\n') || saida.slice(-1500)}\n\`\`\`\n`);
    console.log(`\n--- ${suite}: ---\n${relevantes.join('\n')}`);
  }
  linhas.push({ suite, ok, casos: resumo ? Number(resumo[1]) + Number(resumo[2]) : null, falhas: resumo ? Number(resumo[2]) : null, seg: ((Date.now() - t0) / 1000).toFixed(1) });
}

const modo = 'com 01 a 08';
const total = linhas.reduce((a, l) => a + (l.casos ?? 0), 0);
console.log(`\nBanco montado ${modo}`);
for (const l of linhas) console.log(`${l.ok ? 'OK    ' : 'FALHOU'} ${l.suite}  ${l.casos ?? '?'} casos, ${l.falhas ?? '?'} falha(s)  (${l.seg}s)`);
console.log(falhas ? `\n${falhas} suíte(s) com falha.` : `\nTudo verde (${total} casos).`);

// Relatório em markdown, para avaliação posterior.
const agora = new Date();
const md = `# Resultado dos testes do banco

- **Quando:** ${agora.toLocaleString('pt-BR')}
- **Modo:** banco montado ${modo}${gravar ? ' (snapshots REGRAVADOS nesta rodada)' : ''}
- **Duração:** ${((Date.now() - inicio) / 1000).toFixed(1)} s, Node ${process.version}
- **Veredito:** ${falhas ? `**${falhas} suíte(s) com falha**` : `**tudo verde**, ${total} casos`}

| Suíte | Resultado | Casos | Falhas | Tempo |
|---|---|---|---|---|
${linhas.map((l) => `| ${l.suite} | ${l.ok ? 'OK' : '**FALHOU**'} | ${l.casos ?? '?'} | ${l.falhas ?? '?'} | ${l.seg} s |`).join('\n')}

${detalhes.length ? '## Detalhes das falhas\n\n' + detalhes.join('\n') : '## Falhas\n\nNenhuma.\n'}
## Como interpretar

- Suítes 1 a 7: cada caso tem um resultado esperado escrito no próprio arquivo.
- Suítes 8 e 9 são de caracterização: comparam com \`snapshots/*.json\`. Diferença em caso normal é regressão. Diferença em caso \`ordem|...\` ou \`futuro|...\` pode ser esperada (dispatcher de triggers): revisar e regravar com \`npm run test:gravar-snapshots\`.
`;
fs.mkdirSync(pasta + 'resultados', { recursive: true });
fs.writeFileSync(pasta + 'resultados/ultimo-resultado-banco.md', md);
console.log(`\nRelatório: resultados/ultimo-resultado-banco.md`);
process.exit(falhas ? 1 : 0);
