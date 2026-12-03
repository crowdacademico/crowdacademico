import { Module } from '@nestjs/common';
import { RequestLoggerMiddleware } from './request-logger.middleware';

// Registra o RequestLoggerMiddleware como provider, porque ele injeta o ClsService.
@Module({
  providers: [RequestLoggerMiddleware],
  exports: [RequestLoggerMiddleware],
})
export class LoggingModule {}
