import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { PerfilPesquisadorRequestUpdate } from '../dto/request/perfil-pesquisador.request-update';
import { PerfilPesquisadorServiceUpdateForOther } from '../service/perfil-pesquisador.service.update-for-other';

// O modal Alterar Usuário edita o perfil de outra pessoa por aqui; o próprio perfil é PATCH /perfil-pesquisador.
@Controller('perfil-pesquisador')
export class PerfilPesquisadorControllerUpdateForOther {
  constructor(
    private readonly service: PerfilPesquisadorServiceUpdateForOther,
  ) {}

  @Patch(':id')
  @HttpCode(204)
  alterarDeOutro(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PerfilPesquisadorRequestUpdate,
  ) {
    return this.service.executar(id, dto);
  }
}
