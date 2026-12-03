// Sobe o banco montado com 01 a 08 como um Postgres de verdade na porta 5433, roda o
// kysely-codegen do nest/ contra ele e desliga. Gera nest/src/commons/database/db.types.generated.ts.
// Uso: npm run gerar-tipos (nesta pasta), ou importado pela suíte 21. Não toca no Supabase.
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { montarBanco } from './comum.mjs';

export const ARQUIVO_GERADO = fileURLToPath(
  new URL('../nest/src/commons/database/db.types.generated.ts', import.meta.url),
);

export async function gerarTipos() {
  const db = await montarBanco();
  // maxConnections: o kysely-codegen abre mais de uma conexão; com o padrão (1) a segunda derruba a primeira.
  const servidor = new PGLiteSocketServer({ db, port: 5433, host: '127.0.0.1', maxConnections: 10 });
  await servidor.start();
  const nest = fileURLToPath(new URL('../nest/', import.meta.url));
  try {
    // spawn (assíncrono), não execSync: o servidor roda neste mesmo processo e precisa do laço de eventos livre.
    const codigo = await new Promise((resolve) => {
      const filho = spawn(
        'npx kysely-codegen --dialect postgres --url postgres://postgres@127.0.0.1:5433/postgres ' +
          '--out-file src/commons/database/db.types.generated.ts',
        { cwd: nest, stdio: 'pipe', shell: true },
      );
      filho.on('exit', resolve);
    });
    if (codigo !== 0) throw new Error('kysely-codegen terminou com código ' + codigo);
  } finally {
    await servidor.stop();
    await db.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await gerarTipos();
  console.log('Gerado: ' + ARQUIVO_GERADO);
}
