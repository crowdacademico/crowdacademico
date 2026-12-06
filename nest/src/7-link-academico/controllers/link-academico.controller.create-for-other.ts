import { Body, Controller, Param, ParseIntPipe, Post } from '@nestjs/common';
import { LinkAcademicoRequestCreate } from '../dto/request/link-academico.request-create';
import { LinkAcademicoServiceCreate } from '../service/link-academico.service.create';

// Link acadêmico em nome de OUTRO pesquisador (o POST /link-academico usa sempre quem está logado). Mesmo service,
// só muda de onde vem o idUsuario; quem libera é a RLS (pol_link_insert) com 'link_academico_gerenciar'.
@Controller('link-academico')
export class LinkAcademicoControllerCreateForOther {
  constructor(private readonly service: LinkAcademicoServiceCreate) {}

  @Post(':idUsuario')
  criarParaOutro(
    @Param('idUsuario', ParseIntPipe) idUsuario: number,
    @Body() dto: LinkAcademicoRequestCreate,
  ) {
    return this.service.executar(dto, idUsuario);
  }
}
