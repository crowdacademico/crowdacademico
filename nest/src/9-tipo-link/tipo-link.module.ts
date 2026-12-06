import { Module } from '@nestjs/common';
import { TipoLinkControllerCreate } from './controllers/tipo-link.controller.create';
import { TipoLinkControllerFindAll } from './controllers/tipo-link.controller.findall';
import { TipoLinkControllerFindOne } from './controllers/tipo-link.controller.findone';
import { TipoLinkControllerRemove } from './controllers/tipo-link.controller.remove';
import { TipoLinkControllerUpdate } from './controllers/tipo-link.controller.update';
import { TipoLinkServiceCreate } from './service/tipo-link.service.create';
import { TipoLinkServiceFindAll } from './service/tipo-link.service.findall';
import { TipoLinkServiceFindOne } from './service/tipo-link.service.findone';
import { TipoLinkServiceRemove } from './service/tipo-link.service.remove';
import { TipoLinkServiceUpdate } from './service/tipo-link.service.update';

// Excluir tipo em uso (FK de link_academico ou link_atualizacao) vira 409; a saída é desativar pelo Alterar.
@Module({
  controllers: [
    TipoLinkControllerCreate,
    TipoLinkControllerFindAll,
    TipoLinkControllerFindOne,
    TipoLinkControllerRemove,
    TipoLinkControllerUpdate,
  ],
  providers: [
    TipoLinkServiceCreate,
    TipoLinkServiceFindAll,
    TipoLinkServiceFindOne,
    TipoLinkServiceRemove,
    TipoLinkServiceUpdate,
  ],
})
export class TipoLinkModule {}
