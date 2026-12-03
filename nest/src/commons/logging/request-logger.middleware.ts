import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ClsService } from 'nestjs-cls';

// Uma linha por requisição com o id dela (DOCUMENTACAO_BACKEND.md §2.8). Middleware, porque só no
// res.on('finish') o status é o final. O id vem do nestjs-cls (database.module.ts); aqui só é lido.
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('Requisicao');

  constructor(private readonly cls: ClsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const inicio = Date.now();

    res.on('finish', () => {
      const duracaoMs = Date.now() - inicio;
      const id = this.cls.getId();
      const linha = `[${id}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duracaoMs}ms`;

      if (res.statusCode >= 500) {
        this.logger.error(linha);
      } else if (res.statusCode >= 400) {
        this.logger.warn(linha);
      } else {
        this.logger.log(linha);
      }
    });

    next();
  }
}
