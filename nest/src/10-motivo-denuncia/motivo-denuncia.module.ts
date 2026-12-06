import { Module } from '@nestjs/common';
import { MotivoDenunciaControllerCreate } from './controllers/motivo-denuncia.controller.create';
import { MotivoDenunciaControllerFindAll } from './controllers/motivo-denuncia.controller.findall';
import { MotivoDenunciaControllerFindOne } from './controllers/motivo-denuncia.controller.findone';
import { MotivoDenunciaControllerRemove } from './controllers/motivo-denuncia.controller.remove';
import { MotivoDenunciaControllerUpdate } from './controllers/motivo-denuncia.controller.update';
import { MotivoDenunciaServiceCreate } from './service/motivo-denuncia.service.create';
import { MotivoDenunciaServiceFindAll } from './service/motivo-denuncia.service.findall';
import { MotivoDenunciaServiceFindOne } from './service/motivo-denuncia.service.findone';
import { MotivoDenunciaServiceRemove } from './service/motivo-denuncia.service.remove';
import { MotivoDenunciaServiceUpdate } from './service/motivo-denuncia.service.update';

// Motivo em uso não se exclui (FK em denuncia): o service traduz em 409, e a saída é desativar pelo Alterar.
@Module({
  controllers: [
    MotivoDenunciaControllerCreate,
    MotivoDenunciaControllerFindAll,
    MotivoDenunciaControllerFindOne,
    MotivoDenunciaControllerRemove,
    MotivoDenunciaControllerUpdate,
  ],
  providers: [
    MotivoDenunciaServiceCreate,
    MotivoDenunciaServiceFindAll,
    MotivoDenunciaServiceFindOne,
    MotivoDenunciaServiceRemove,
    MotivoDenunciaServiceUpdate,
  ],
})
export class MotivoDenunciaModule {}
