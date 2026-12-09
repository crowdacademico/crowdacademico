import { Module } from '@nestjs/common';
import { ComentarioControllerCreate } from './controllers/comentario.controller.create';
import { ComentarioControllerFindAll } from './controllers/comentario.controller.findall';
import { ComentarioControllerFindAllModeration } from './controllers/comentario.controller.findall-moderation';
import { ComentarioControllerRemove } from './controllers/comentario.controller.remove';
import { ComentarioControllerUpdate } from './controllers/comentario.controller.update';
import { ComentarioServiceCreate } from './service/comentario.service.create';
import { ComentarioServiceFindAll } from './service/comentario.service.findall';
import { ComentarioServiceFindAllModeration } from './service/comentario.service.findall-moderation';
import { ComentarioServiceRemove } from './service/comentario.service.remove';
import { ComentarioServiceUpdate } from './service/comentario.service.update';

@Module({
  controllers: [
    ComentarioControllerCreate,
    // GET /comentario/moderacao: a tela Comentários da moderação.
    ComentarioControllerFindAllModeration,
    ComentarioControllerFindAll,
    ComentarioControllerUpdate,
    ComentarioControllerRemove,
  ],
  providers: [
    ComentarioServiceCreate,
    ComentarioServiceFindAll,
    ComentarioServiceFindAllModeration,
    ComentarioServiceUpdate,
    ComentarioServiceRemove,
  ],
})
export class ComentarioModule {}
