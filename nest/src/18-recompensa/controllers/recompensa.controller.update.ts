import { Body, Controller, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { RecompensaRequestUpdate } from '../dto/request/recompensa.request-update';
import { RecompensaServiceUpdate } from '../service/recompensa.service.update';

@Controller('recompensa')
export class RecompensaControllerUpdate {
  constructor(private readonly service: RecompensaServiceUpdate) {}

  @Patch(':idRecompensa')
  alterar(
    @Param('idRecompensa', ParseIntPipe) idRecompensa: number,
    @Body() dto: RecompensaRequestUpdate,
  ) {
    return this.service.executar(idRecompensa, dto);
  }
}
