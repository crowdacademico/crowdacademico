import { Module } from '@nestjs/common';
import { RecompensaControllerCreate } from './controllers/recompensa.controller.create';
import { RecompensaControllerFindAll } from './controllers/recompensa.controller.findall';
import { RecompensaControllerRemove } from './controllers/recompensa.controller.remove';
import { RecompensaControllerUpdate } from './controllers/recompensa.controller.update';
import { RecompensaServiceCreate } from './service/recompensa.service.create';
import { RecompensaServiceFindAll } from './service/recompensa.service.findall';
import { RecompensaServiceRemove } from './service/recompensa.service.remove';
import { RecompensaServiceUpdate } from './service/recompensa.service.update';

@Module({
  controllers: [
    RecompensaControllerFindAll,
    RecompensaControllerCreate,
    RecompensaControllerUpdate,
    RecompensaControllerRemove,
  ],
  providers: [
    RecompensaServiceFindAll,
    RecompensaServiceCreate,
    RecompensaServiceUpdate,
    RecompensaServiceRemove,
  ],
})
export class RecompensaModule {}
