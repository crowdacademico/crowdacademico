import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoConverter } from '../dto/converter/termo-uso.converter';
import { TermoUsoResponse } from '../dto/response/termo-uso.response';

// Torna uma versão a vigente do seu tipo (Criar nunca ativa sozinho): desativa a atual e ativa o alvo, na mesma
// transação. Serve para promover um rascunho revisado ou voltar a uma versão antiga.
@Injectable()
export class TermoUsoServiceActivate {
  constructor(private readonly database: DatabaseService) {}

  async executar(id: number): Promise<TermoUsoResponse> {
    const alvo = await this.database
      .obterBanco()
      .selectFrom('termos_de_uso')
      .select(['id_termo', 'tipo'])
      .where('id_termo', '=', id)
      .executeTakeFirst();

    if (!alvo) {
      throw new NotFoundException('Versão do Termo de Uso não encontrada.');
    }

    await this.database
      .obterBanco()
      .updateTable('termos_de_uso')
      .set({ ativo: false })
      .where('tipo', '=', alvo.tipo)
      .where('ativo', '=', true)
      .where('id_termo', '!=', id)
      .execute();

    const linha = await this.database
      .obterBanco()
      .updateTable('termos_de_uso')
      .set({ ativo: true })
      .where('id_termo', '=', id)
      .returningAll()
      .executeTakeFirst();

    if (!linha) {
      // pol_termos_update exige 'termos_uso_gerenciar': se o UPDATE não afetou nada apesar do SELECT acima ter
      // achado a linha (pol_termos_select é USING(true)), é falta de permissão, não inexistência.
      throw new ForbiddenException(
        'Você não tem permissão para tornar esta versão vigente.',
      );
    }

    return TermoUsoConverter.paraResponseDto(linha);
  }
}
