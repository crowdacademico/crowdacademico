import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarLogComResponsavel } from '../util/log-auditoria.util.consulta';
import { LogAuditoriaConverter } from '../dto/converter/log-auditoria.converter';
import { LogAuditoriaResponse } from '../dto/response/log-auditoria.response';

// Últimas N ações do PRÓPRIO usuário logado, de QUALQUER tabela: usado pelo sino "Atividade recente" do
// cabeçalho. Diferente de LogAuditoriaServiceFindAll (que filtra por `tabela`, uma de cada vez, para o botão
// "Ver log" embaixo de cada listagem): aqui não recebe `tabela` nenhuma, só limita quantidade; é "o que EU fiz
// recentemente", não "o histórico de uma tabela".
//
// pol_log_auditoria_select (04_rls_policies.sql [04-L]) deixa qualquer usuário ver as próprias linhas (além de
// log_visualizar, visão administrativa); sem essa policy aplicada no banco, esta query voltaria vazia para quem
// não tem log_visualizar, mesmo sendo o autor das próprias linhas.
const LIMITE_ATIVIDADE_RECENTE = 10;

@Injectable()
export class LogAuditoriaServiceMyActivity {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<LogAuditoriaResponse[]> {
    const linhas = await consultarLogComResponsavel(this.database.getDb())
      .where('log_auditoria.id_usuario_responsavel', '=', idUsuario)
      .limit(LIMITE_ATIVIDADE_RECENTE)
      .execute();

    return linhas.map((linha) => LogAuditoriaConverter.paraResponseDto(linha));
  }
}
