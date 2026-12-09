import { Body, Controller, Post } from '@nestjs/common';
import { RecompensaRequestCreate } from '../dto/request/recompensa.request-create';
import { RecompensaServiceCreate } from '../service/recompensa.service.create';

@Controller('recompensa')
export class RecompensaControllerCreate {
  constructor(private readonly service: RecompensaServiceCreate) {}

  @Post()
  criar(@Body() dto: RecompensaRequestCreate) {
    return this.service.executar(dto);
  }
}
