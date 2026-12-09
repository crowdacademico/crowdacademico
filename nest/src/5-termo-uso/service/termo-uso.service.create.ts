import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoRequestCreate } from '../dto/request/termo-uso.request-create';
import { TermoUsoResponse } from '../dto/response/termo-uso.response';
import { TermoUsoConverter } from '../dto/converter/termo-uso.converter';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

// Publicar versão nova NUNCA ativa sozinha: o fluxo real é criar rascunho, a "staff" revisar/procurar erro de
// português, e SÓ DEPOIS o administrador tornar essa versão vigente manualmente (ver TermoUsoServiceActivate). É
// um INSERT simples, sempre `ativo: false`, sem tocar em mais nenhuma linha.
@Injectable()
export class TermoUsoServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(dto: TermoUsoRequestCreate): Promise<TermoUsoResponse> {
    const linha = await this.database
      .obterBanco()
      .insertInto('termos_de_uso')
      .values({
        tipo: dto.tipo,
        versao: dto.versao,
        conteudo: dto.conteudo,
        ativo: false,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
      // Versão duplicada no mesmo tipo segue para o filtro global (mensagens-duplicidade.constants.ts).
      .catch(
        recusaDaRlsVira403(
          'Você não tem permissão para publicar uma nova versão do Termo de Uso.',
        ),
      );
    return TermoUsoConverter.paraResponseDto(linha);
  }
}
