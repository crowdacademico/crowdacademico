import { Module } from '@nestjs/common';
import { ArquivoControllerAvatar } from './controllers/arquivo.controller.avatar';
import { ArquivoControllerConfirmUpload } from './controllers/arquivo.controller.confirm-upload';
import { ArquivoControllerFindOne } from './controllers/arquivo.controller.findone';
import { ArquivoControllerStartUpload } from './controllers/arquivo.controller.start-upload';
import { ArquivoControllerRemove } from './controllers/arquivo.controller.remove';
import { ArquivoServiceConfirmUpload } from './service/arquivo.service.confirm-upload';
import { ArquivoServiceFindOne } from './service/arquivo.service.findone';
import { ArquivoServiceStartUpload } from './service/arquivo.service.start-upload';
import { ArquivoServiceCleanOrphans } from './service/arquivo.service.clean-orphans';
import { ArquivoServiceRemove } from './service/arquivo.service.remove';
import { ArquivoServiceResolveAvatar } from './service/arquivo.service.resolve-avatar';

// StorageModule é @Global(). Os exportados servem 1-usuario: ResolveAvatar monta a URL do avatar, e Remove
// desativa a foto anterior na troca.
@Module({
  controllers: [
    ArquivoControllerStartUpload,
    ArquivoControllerConfirmUpload,
    ArquivoControllerFindOne,
    ArquivoControllerRemove,
    ArquivoControllerAvatar,
  ],
  providers: [
    ArquivoServiceStartUpload,
    ArquivoServiceConfirmUpload,
    ArquivoServiceFindOne,
    ArquivoServiceRemove,
    ArquivoServiceResolveAvatar,
    ArquivoServiceCleanOrphans,
  ],
  exports: [ArquivoServiceResolveAvatar, ArquivoServiceRemove],
})
export class ArquivoModule {}
