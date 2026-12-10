import { Controller, Get } from '@nestjs/common';
import { TarefaAutomaticaResponse } from '../dto/response/tarefa-automatica.response';
import { TarefaAutomaticaServiceFindAll } from '../service/tarefa-automatica.service.findall';

@Controller('tarefa-automatica')
export class TarefaAutomaticaControllerFindAll {
  constructor(private readonly service: TarefaAutomaticaServiceFindAll) {}

  @Get()
  listar(): TarefaAutomaticaResponse[] {
    return this.service.executar();
  }
}
