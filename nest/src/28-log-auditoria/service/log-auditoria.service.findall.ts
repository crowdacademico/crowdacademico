import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarLogComResponsavel } from '../util/log-auditoria.util.query';
import {
  paginar,
  ResultadoPaginado,
} from '../../commons/database/paginacao.util';
import { LogAuditoriaConverter } from '../dto/converter/log-auditoria.converter';
import { LogAuditoriaRequestList } from '../dto/request/log-auditoria.request-list';
import { LogAuditoriaResponse } from '../dto/response/log-auditoria.response';

// O painel "Ver log" mostra as últimas 20 alterações; não é o teto de segurança de paginacao.util.ts.
const TAMANHO_PADRAO_LOG = 20;

@Injectable()
export class LogAuditoriaServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    query: LogAuditoriaRequestList,
  ): Promise<ResultadoPaginado<LogAuditoriaResponse>> {
    // pol_log_auditoria_select (04_rls_policies.sql [04-L]) já exige
    // tem_permissao('log_visualizar') - sem ela, a query abaixo volta
    // vazia (RLS filtra a nível de linha), não dá erro.
    const consulta = consultarLogComResponsavel(this.database.obterBanco())
      // Uma tela pode juntar mais de uma tabela (Pontuação: pesos e faixas), separadas por vírgula.
      .where(
        'log_auditoria.tabela',
        'in',
        query.tabela.split(',').map((tabela) => tabela.trim()),
      );

    const resultado = await paginar(consulta, {
      pagina: query.pagina,
      tamanho: query.tamanho ?? TAMANHO_PADRAO_LOG,
    });

    return {
      ...resultado,
      dados: resultado.dados.map((linha) =>
        LogAuditoriaConverter.paraResponseDto(linha),
      ),
    };
  }
}
