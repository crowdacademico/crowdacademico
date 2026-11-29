import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarLogComResponsavel } from '../util/log-auditoria.util.consulta';
import {
  paginar,
  ResultadoPaginado,
} from '../../commons/database/paginacao.util';
import { LogAuditoriaConverter } from '../dto/converter/log-auditoria.converter';
import { LogAuditoriaRequestList } from '../dto/request/log-auditoria.request-list';
import { LogAuditoriaResponse } from '../dto/response/log-auditoria.response';

// Tamanho de página BEM menor que o teto de segurança (500) usado em
// usuario/configuracao (paginacao.util.ts) - de propósito. Aqui não é um
// teto "pra nunca baixar tudo por acidente", é o tamanho de verdade do
// painel "Ver log" (botão no fundo de cada tabela, GenericTable): mostrar
// as últimas 20 alterações é o caso de uso real, não um catálogo inteiro.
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
    const consulta = consultarLogComResponsavel(this.database.getDb())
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
