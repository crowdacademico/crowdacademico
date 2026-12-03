import { Controller, Get } from '@nestjs/common';
import { UsuarioPapelServiceFindAll } from '../service/usuario-papel.service.findall';

// Sem :idUsuario, não conflita com GET /usuario-papel/:idUsuario. Exige login; pol_usuariopapel_select (04) mostra
// a cada um os próprios vínculos, e os de todos a quem tem papel_gerenciar.
@Controller('usuario-papel')
export class UsuarioPapelControllerFindAllGlobal {
  constructor(private readonly service: UsuarioPapelServiceFindAll) {}

  @Get()
  listar() {
    return this.service.executar();
  }
}
