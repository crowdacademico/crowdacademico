import { Pool, PoolClient } from 'pg';

// A sequência do GlobalDbInterceptor só em volta do trabalho de banco, para rota @SemTransacaoGlobal()
// (DOCUMENTACAO_BACKEND.md §2.2-B). Esquecer o set_config não dá erro: a RLS fica cega. As variáveis são locais
// à transação e parametrizadas; app.token_sessao_atual deixa quem contribuiu sem conta ler a própria contribuição.
export interface SessaoTransacaoCurta {
  idUsuario?: number | null;
  tokenSessao?: string | null;
}

export async function executarTransacaoCurta<T>(
  pool: Pool,
  sessao: SessaoTransacaoCurta,
  trabalho: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  // Se até o ROLLBACK falhar, a conexão está em estado desconhecido: não devolve ao pool, descarta.
  let descartarConexao = false;
  try {
    await client.query('BEGIN');
    await client.query(
      'SELECT set_config($1, $2, true), set_config($3, $4, true)',
      [
        'app.id_usuario_atual',
        sessao.idUsuario == null ? '' : String(sessao.idUsuario),
        'app.token_sessao_atual',
        sessao.tokenSessao ?? '',
      ],
    );
    const resultado = await trabalho(client);
    await client.query('COMMIT');
    return resultado;
  } catch (erro) {
    try {
      await client.query('ROLLBACK');
    } catch {
      descartarConexao = true;
    }
    // Sempre o erro ORIGINAL (o do trabalho/COMMIT), nunca o do ROLLBACK: é ele que o PostgresExceptionFilter
    // traduz para a resposta HTTP.
    throw erro;
  } finally {
    client.release(descartarConexao);
  }
}
