import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { MotivoDenunciaConverter } from '../dto/converter/motivo-denuncia.converter';
import { MotivoDenunciaRequestCreate } from '../dto/request/motivo-denuncia.request-create';
import { MotivoDenunciaResponse } from '../dto/response/motivo-denuncia.response';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

@Injectable()
export class MotivoDenunciaServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    dto: MotivoDenunciaRequestCreate,
  ): Promise<MotivoDenunciaResponse> {
    const db = this.database.obterBanco();
    const linha = await db
      .insertInto('motivo_denuncia')
      .values({
        descricao: dto.descricao,
        tipo: dto.tipo,
        ...(dto.ativo !== undefined ? { ativo: dto.ativo } : {}),
      })
      .returningAll()
      .executeTakeFirstOrThrow()
      // Descrição duplicada no mesmo tipo (uq_motivo_denuncia_descricao_normalizada) segue para o filtro global,
      // que tem a mensagem certa (mensagens-duplicidade.constants.ts); aqui fica só a checagem de RLS.
      .catch(
        recusaDaRlsVira403(
          'Você não tem permissão para cadastrar motivo de denúncia.',
        ),
      );

    return MotivoDenunciaConverter.paraResponseDto(linha);
  }
}
