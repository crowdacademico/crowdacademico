import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ARMAZENAMENTO_SERVICE } from './storage.constants';
import { S3CompativelArmazenamentoService } from './s3-compativel-armazenamento.service';

// Global. Provedor incompatível com S3 seria uma classe nova no useExisting; os módulos só conhecem
// ARMAZENAMENTO_SERVICE.
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    S3CompativelArmazenamentoService,
    {
      provide: ARMAZENAMENTO_SERVICE,
      useExisting: S3CompativelArmazenamentoService,
    },
  ],
  exports: [ARMAZENAMENTO_SERVICE],
})
export class StorageModule {}
