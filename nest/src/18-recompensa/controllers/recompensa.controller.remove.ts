import {
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { RecompensaServiceRemove } from '../service/recompensa.service.remove';

@Controller('recompensa')
export class RecompensaControllerRemove {
  constructor(private readonly service: RecompensaServiceRemove) {}

  @Delete(':idRecompensa')
  @HttpCode(204)
  async excluir(
    @Param('idRecompensa', ParseIntPipe) idRecompensa: number,
  ): Promise<void> {
    await this.service.executar(idRecompensa);
  }
}
