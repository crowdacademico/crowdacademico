import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { CampanhaServiceFindOne } from '../service/campanha.service.findone';
import { Publico } from '../../commons/auth/publico.decorator';

// Página pública: quem vê o quê é pol_campanha_select (04), com a sessão montada pelo GlobalDbInterceptor.
@Controller('campanha')
export class CampanhaControllerFindOne {
  constructor(private readonly service: CampanhaServiceFindOne) {}

  @Get(':id')
  @Publico()
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.executar(id);
  }
}
