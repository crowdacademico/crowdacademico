import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Publico } from '../../commons/auth/publico.decorator';
import { RecompensaServiceFindAll } from '../service/recompensa.service.findall';

// Recompensa = o Mural dos apoiadores (DOCUMENTACAO_BACKEND.md §21.2). O mural é público: aparece na página da campanha.
@Controller('recompensa')
export class RecompensaControllerFindAll {
  constructor(private readonly service: RecompensaServiceFindAll) {}

  @Get('mural/:idCampanha')
  @Publico()
  buscarMural(@Param('idCampanha', ParseIntPipe) idCampanha: number) {
    return this.service.executar(idCampanha);
  }
}
