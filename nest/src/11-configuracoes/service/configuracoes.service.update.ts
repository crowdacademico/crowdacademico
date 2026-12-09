import { Injectable } from '@nestjs/common';
import { camposParaAtualizar } from '../../commons/database/campos-para-atualizar.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { DatabaseService } from '../../commons/database/database.service';
import { ConfiguracoesConverter } from '../dto/converter/configuracoes.converter';
import { ConfiguracoesRequestUpdate } from '../dto/request/configuracoes.request-update';
import { ConfiguracoesResponse } from '../dto/response/configuracoes.response';

@Injectable()
export class ConfiguracoesServiceUpdate {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    idConfig: number,
    dto: ConfiguracoesRequestUpdate,
  ): Promise<ConfiguracoesResponse> {
    const db = this.database.obterBanco();

    const campos = camposParaAtualizar({
      valor: dto.valor,
      descricao: dto.descricao,
      ativo: dto.ativo,
      publica: dto.publica,
    });

    const linha = await db
      .updateTable('configuracoes')
      .set(campos)
      .where('id_config', '=', idConfig)
      .returningAll()
      .executeTakeFirst();

    if (!linha) {
      // pol_config_update (04): dono (id_usuario = self) OU
      // 'configuracao_gerenciar' pra linha global. 0 linhas afetadas sem
      // erro é a RLS filtrando - diferencia de "não existe".
      return await distinguir404ou403(
        db,
        'configuracoes',
        { id_config: idConfig },
        `Configuração ${idConfig} não encontrada`,
        'Sem permissão para editar esta configuração.',
      );
    }

    return ConfiguracoesConverter.paraResponseDto(linha);
  }
}
