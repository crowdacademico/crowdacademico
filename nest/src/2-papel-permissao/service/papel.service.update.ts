import { Injectable } from '@nestjs/common';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { PapelRequestUpdate } from '../dto/request/papel.request-update';
import { PapelResponse } from '../dto/response/papel.response';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

@Injectable()
export class PapelServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  // Só `nome` e `descricao` são atualizáveis (GRANT UPDATE (nome, descricao) ON papel - 06_grants.sql
  // [06-B] - a coluna `codigo`, que as triggers de RBAC leem, não tem
  // GRANT nenhum: nem chega a ser possível tentar mudá-la por aqui, o DTO
  // nem tem esse campo).
  async executar(
    idPapel: number,
    dto: PapelRequestUpdate,
  ): Promise<PapelResponse> {
    const db = this.database.obterBanco();
    const linha = await db
      .updateTable('papel')
      .set({ nome: dto.nome, descricao: dto.descricao?.trim() || null })
      .where('id_papel', '=', idPapel)
      .returningAll()
      .executeTakeFirst()
      // Nome duplicado segue para o filtro global (mensagens-duplicidade.constants.ts).
      .catch(
        recusaDaRlsVira403('Você não tem permissão para renomear papéis.'),
      );

    if (!linha) {
      // pol_papel_update (04): exige tem_permissao('papel_gerenciar'). 0
      // linhas afetadas sem erro é a RLS filtrando - diferencia de "não
      // existe" (só há uma condição no WHERE, o id).
      return await distinguir404ou403(
        db,
        'papel',
        { id_papel: idPapel },
        `Papel ${idPapel} não encontrado.`,
        'Você não tem permissão para renomear papéis.',
      );
    }

    return {
      idPapel: linha.id_papel,
      nome: linha.nome,
      codigo: linha.codigo,
      descricao: linha.descricao,
      ordemExibicao: linha.ordem_exibicao,
    };
  }
}
