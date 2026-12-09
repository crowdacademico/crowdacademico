import { exigirEmailConfirmado } from '../../commons/seguranca/email-confirmado.util';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { CAMPANHA_COLUNAS_SELECT } from '../constants/campanha.constants';
import { CampanhaConverter } from '../dto/converter/campanha.converter';
import { CampanhaResponse } from '../dto/response/campanha.response';

// O dono envia a campanha para aprovação; a mesma rota faz o reenvio da rejeitada. Quem decide é o banco (RLS,
// trg_campanha_valida_transicao e trg_campanha_valida_completude, DOCUMENTACAO_BD.md [05-K-2]). aprovado_em e
// id_admin ficam de fora: a trigger recusa a mudança, e a rota não vira autoaprovação.
@Injectable()
export class CampanhaServiceSubmit {
  constructor(private readonly database: DatabaseService) {}

  async executar(id: number): Promise<CampanhaResponse> {
    await exigirEmailConfirmado(
      this.database.obterBanco(),
      'enviar a campanha para análise',
    );
    const linha = await this.database
      .obterBanco()
      .updateTable('campanha')
      .set({ status: 'aguardando_aprovacao' })
      .where('id_campanha', '=', id)
      .where('status', 'in', ['rascunho', 'rejeitado'])
      .returning(CAMPANHA_COLUNAS_SELECT)
      .executeTakeFirst();

    if (!linha) {
      const existe = await this.database
        .obterBanco()
        .selectFrom('campanha')
        .select('status')
        .where('id_campanha', '=', id)
        .executeTakeFirst();
      if (!existe) {
        throw new NotFoundException('Campanha não encontrada.');
      }
      // 409: é o estado da campanha que não deixa, não falta de permissão (mesmo código do aprovar/rejeitar).
      if (existe.status !== 'rascunho' && existe.status !== 'rejeitado') {
        throw new ConflictException(
          'Só uma campanha em rascunho ou rejeitada pode ser enviada para aprovação.',
        );
      }
      throw new ForbiddenException('Sem permissão para enviar esta campanha.');
    }

    return CampanhaConverter.paraResponseDto(linha);
  }
}
