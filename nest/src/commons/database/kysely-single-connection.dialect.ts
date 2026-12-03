import {
  CompiledQuery,
  DatabaseConnection,
  DatabaseIntrospector,
  Dialect,
  DialectAdapter,
  Driver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  QueryCompiler,
  QueryResult,
} from 'kysely';
import { PoolClient } from 'pg';

// O Kysely só executa no client que o GlobalDbInterceptor abriu, então as transações daqui são no-op: não chame
// db.transaction() (DOCUMENTACAO_BACKEND.md §2.4). Um erro do Postgres aborta a transação inteira, e um try/catch
// no JS não desfaz isso: o COMMIT vira ROLLBACK em silêncio. Para tentar algo que pode falhar, use comPontoDeRetorno.
class SingleConnection implements DatabaseConnection {
  constructor(private readonly client: PoolClient) {}

  async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
    const resultado = await this.client.query(
      compiledQuery.sql,
      compiledQuery.parameters as unknown[],
    );
    return {
      rows: resultado.rows as R[],
      numAffectedRows:
        resultado.rowCount != null ? BigInt(resultado.rowCount) : undefined,
    };
  }

  // eslint-disable-next-line require-yield, @typescript-eslint/require-await -- assinatura exigida pela interface DatabaseConnection do Kysely
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error(
      'Streaming não é suportado por KyselySingleConnectionDialect - nenhum ' +
        'módulo usa .stream() hoje; se precisar, isso vai exigir um driver diferente.',
    );
  }
}

class SingleConnectionDriver implements Driver {
  constructor(private readonly client: PoolClient) {}
  async init(): Promise<void> {}
  // eslint-disable-next-line @typescript-eslint/require-await -- assinatura exigida pela interface Driver do Kysely
  async acquireConnection(): Promise<DatabaseConnection> {
    return new SingleConnection(this.client);
  }
  async beginTransaction(): Promise<void> {}
  async commitTransaction(): Promise<void> {}
  async rollbackTransaction(): Promise<void> {}
  async releaseConnection(): Promise<void> {}
  async destroy(): Promise<void> {}
}

export class KyselySingleConnectionDialect implements Dialect {
  constructor(private readonly client: PoolClient) {}

  createDriver(): Driver {
    return new SingleConnectionDriver(this.client);
  }
  createQueryCompiler(): QueryCompiler {
    return new PostgresQueryCompiler();
  }
  createAdapter(): DialectAdapter {
    return new PostgresAdapter();
  }
  createIntrospector(db: Kysely<any>): DatabaseIntrospector {
    return new PostgresIntrospector(db);
  }
}
