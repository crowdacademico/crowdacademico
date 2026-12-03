import { Controller, Get, Query } from '@nestjs/common';
import { MotivoDenunciaRequestList } from '../dto/request/motivo-denuncia.request-list';
import { MotivoDenunciaServiceFindAll } from '../service/motivo-denuncia.service.findall';
import { Publico } from '../../commons/auth/publico.decorator';

// @Publico(): quem abre o formulário de denúncia vê as opções sem login (pol_motivo_select é aberta).
@Controller('motivo-denuncia')
export class MotivoDenunciaControllerFindAll {
  constructor(private readonly service: MotivoDenunciaServiceFindAll) {}

  @Get()
  @Publico()
  listar(@Query() filtro: MotivoDenunciaRequestList) {
    return this.service.executar(filtro);
  }
}
