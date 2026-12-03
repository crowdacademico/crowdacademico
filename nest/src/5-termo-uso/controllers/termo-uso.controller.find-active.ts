import { Controller, Get, ParseEnumPipe, Query } from '@nestjs/common';
import { TermoUsoServiceFindActive } from '../service/termo-uso.service.find-active';
import { TIPOS_TERMO } from '../../commons/database/db.types';
import type { TipoTermo } from '../../commons/database/db.types';
import { Publico } from '../../commons/auth/publico.decorator';

// @Publico(): o Cadastro lê o termo antes de existir conta. tipo é obrigatório: há uma versão ativa por tipo.
@Controller('termos-uso')
export class TermoUsoControllerFindActive {
  constructor(private readonly service: TermoUsoServiceFindActive) {}

  @Get('ativo')
  @Publico()
  ativo(@Query('tipo', new ParseEnumPipe(TIPOS_TERMO)) tipo: TipoTermo) {
    return this.service.executar(tipo);
  }
}
