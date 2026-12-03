import { Controller, Get, Param, ParseIntPipe, Req } from '@nestjs/common';
import type { Request } from 'express';
import { PerfilPesquisadorServiceFindOne } from '../service/perfil-pesquisador.service.findone';
import { PerfilPesquisadorServiceFindOneScore } from '../service/perfil-pesquisador.service.findone-score';
import { Publico } from '../../commons/auth/publico.decorator';

// @Publico(): o perfil aparece na página da campanha. Com login, o service sabe se é o dono vendo o próprio CPF.
@Controller('perfil-pesquisador')
export class PerfilPesquisadorControllerFindOne {
  constructor(
    private readonly service: PerfilPesquisadorServiceFindOne,
    private readonly serviceScore: PerfilPesquisadorServiceFindOneScore,
  ) {}

  @Get(':id')
  @Publico()
  buscar(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    return this.service.executar(id, request.user?.idUsuario ?? null);
  }

  @Get(':id/score')
  @Publico()
  buscarScore(@Param('id', ParseIntPipe) id: number) {
    return this.serviceScore.executar(id);
  }
}
