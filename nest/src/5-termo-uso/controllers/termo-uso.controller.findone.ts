import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { TermoUsoServiceFindOne } from '../service/termo-uso.service.findone';

// Registrado depois de FindActive: as rotas resolvem por ordem, e /termos-uso/ativo cairia aqui como :id.
@Controller('termos-uso')
export class TermoUsoControllerFindOne {
  constructor(private readonly service: TermoUsoServiceFindOne) {}

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.executar(id);
  }
}
