import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../commons/database/database.constants';
import { Publico } from '../commons/auth/publico.decorator';
import { SemTransacaoGlobal } from '../commons/database/sem-transacao-global.decorator';

// GET /health, público: a plataforma de deploy chama de tempos em tempos para saber se o processo está vivo. PG_POOL
// direto e @SemTransacaoGlobal(): testa só a conexão com o Postgres, com uma conexão por checagem e sem a transação por
// requisição do GlobalDbInterceptor.
@Controller('health')
@SemTransacaoGlobal()
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get()
  @Publico()
  async verificar() {
    try {
      await this.pool.query('SELECT 1');
      return { status: 'ok', banco: 'conectado' };
    } catch {
      // 503, não 500: a aplicação está de pé, quem caiu foi o banco, e a plataforma espera em vez de reiniciar.
      throw new HttpException(
        { status: 'erro', banco: 'sem conexão' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
