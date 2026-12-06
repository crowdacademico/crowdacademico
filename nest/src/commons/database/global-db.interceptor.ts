import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Kysely } from 'kysely';
import { ClsService } from 'nestjs-cls';
import { Pool } from 'pg';
import { lastValueFrom, Observable, of } from 'rxjs';
import '../auth/usuario-autenticado.interface';
import {
  CLS_KEY_KYSELY_DB,
  PG_POOL,
  PG_SESSION_VAR_ID_USUARIO_ATUAL,
} from './database.constants';
import { DB } from './db.types';
import { CHAVE_SEM_TRANSACAO_GLOBAL } from './sem-transacao-global.decorator';
import { KyselySingleConnectionDialect } from './kysely-single-connection.dialect';

// Uma transação por requisição (DOCUMENTACAO_BACKEND.md §2.2): pega um client, BEGIN, set_config do
// app.id_usuario_atual (vazio para anônimo), guarda no CLS um Kysely preso a esse client, e no fim COMMIT ou
// ROLLBACK, com release sempre. Rota com @SemTransacaoGlobal() pula tudo isso.
@Injectable()
export class GlobalDbInterceptor implements NestInterceptor {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly cls: ClsService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    // Decidido ANTES de pedir client ao pool: é o ponto inteiro da exceção (não prender conexão).
    const semTransacao = this.reflector.getAllAndOverride<boolean | undefined>(
      CHAVE_SEM_TRANSACAO_GLOBAL,
      [context.getHandler(), context.getClass()],
    );
    if (semTransacao === true) {
      return next.handle() as Observable<unknown>;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const idUsuario = request.user?.idUsuario ?? null;
      await client.query('SELECT set_config($1, $2, true)', [
        PG_SESSION_VAR_ID_USUARIO_ATUAL,
        idUsuario !== null ? String(idUsuario) : '',
      ]);

      const db = new Kysely<DB>({
        dialect: new KyselySingleConnectionDialect(client),
      });
      this.cls.set(CLS_KEY_KYSELY_DB, db);

      const resultado: unknown = await lastValueFrom(
        next.handle() as Observable<unknown>,
        { defaultValue: undefined },
      );
      await client.query('COMMIT');
      return of(resultado);
    } catch (erro) {
      await client.query('ROLLBACK').catch(() => {
        // Se o ROLLBACK falhar (ex.: conexão já caiu), não deixa esconder o
        // erro original - ele é o que importa pra quem chamou.
      });
      throw erro;
    } finally {
      client.release();
    }
  }
}
