import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarLogComResponsavel } from '../util/log-auditoria.util.query';
import { LogAuditoriaConverter } from '../dto/converter/log-auditoria.converter';
import { LogAuditoriaResponse } from '../dto/response/log-auditoria.response';

// Últimas ações da própria pessoa, de qualquer tabela (sino "Atividade recente"). pol_log_auditoria_select
// (DOCUMENTACAO_BD.md [04-L]) deixa cada um ver as próprias linhas mesmo sem log_visualizar.
const LIMITE_ATIVIDADE_RECENTE = 10;

@Injectable()
export class LogAuditoriaServiceMyActivity {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<LogAuditoriaResponse[]> {
    const linhas = await consultarLogComResponsavel(this.database.obterBanco())
      .where('log_auditoria.id_usuario_responsavel', '=', idUsuario)
      .limit(LIMITE_ATIVIDADE_RECENTE)
      .execute();

    return linhas.map((linha) => LogAuditoriaConverter.paraResponseDto(linha));
  }
}
