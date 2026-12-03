import { Module } from '@nestjs/common';
import { AreaConhecimentoControllerCreate } from './controllers/area-conhecimento.controller.create';
import { AreaConhecimentoControllerFindAll } from './controllers/area-conhecimento.controller.findall';
import { AreaConhecimentoControllerFindOne } from './controllers/area-conhecimento.controller.findone';
import { AreaConhecimentoControllerRemove } from './controllers/area-conhecimento.controller.remove';
import { AreaConhecimentoControllerUpdate } from './controllers/area-conhecimento.controller.update';
import { AreaConhecimentoServiceCreate } from './service/area-conhecimento.service.create';
import { AreaConhecimentoServiceFindAll } from './service/area-conhecimento.service.findall';
import { AreaConhecimentoServiceFindOne } from './service/area-conhecimento.service.findone';
import { AreaConhecimentoServiceRemove } from './service/area-conhecimento.service.remove';
import { AreaConhecimentoServiceUpdate } from './service/area-conhecimento.service.update';

// Excluir área em uso (FK de campanha) vira 409 com onde está em uso; a saída é desativar pelo Alterar.
@Module({
  controllers: [
    AreaConhecimentoControllerCreate,
    AreaConhecimentoControllerFindAll,
    AreaConhecimentoControllerFindOne,
    AreaConhecimentoControllerRemove,
    AreaConhecimentoControllerUpdate,
  ],
  providers: [
    AreaConhecimentoServiceCreate,
    AreaConhecimentoServiceFindAll,
    AreaConhecimentoServiceFindOne,
    AreaConhecimentoServiceRemove,
    AreaConhecimentoServiceUpdate,
  ],
})
export class AreaConhecimentoModule {}
