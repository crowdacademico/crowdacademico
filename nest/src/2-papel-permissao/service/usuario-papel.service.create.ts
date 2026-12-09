import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { UsuarioPapelRequestCreate } from '../dto/request/usuario-papel.request-create';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

@Injectable()
export class UsuarioPapelServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(dto: UsuarioPapelRequestCreate): Promise<void> {
    // pol_usuariopapel_insert (04) exige tem_permissao('papel_atribuir').
    await this.database
      .obterBanco()
      .insertInto('usuario_papel')
      .values({ id_usuario: dto.idUsuario, id_papel: dto.idPapel })
      .execute()
      // Papel já atribuído segue para o filtro global (mensagens-duplicidade.constants.ts).
      .catch(
        recusaDaRlsVira403('Você não tem permissão para atribuir papéis.'),
      );
  }
}
