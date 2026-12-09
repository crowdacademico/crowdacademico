import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { PapelPermissaoRequestCreate } from '../dto/request/papel-permissao.request-create';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

@Injectable()
export class PapelPermissaoServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(dto: PapelPermissaoRequestCreate): Promise<void> {
    // pol_papelperm_insert (04) exige tem_permissao('papel_gerenciar').
    await this.database
      .obterBanco()
      .insertInto('papel_permissao')
      .values({ id_papel: dto.idPapel, id_permissao: dto.idPermissao })
      .execute()
      // Permissão já concedida segue para o filtro global (mensagens-duplicidade.constants.ts).
      .catch(
        recusaDaRlsVira403('Você não tem permissão para conceder permissões.'),
      );
  }
}
