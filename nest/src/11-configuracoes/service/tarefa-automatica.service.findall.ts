import { Injectable } from '@nestjs/common';
import { intervalosDasTarefas } from '../../commons/agendamento/tarefa-automatica';
import { TarefaAutomaticaResponse } from '../dto/response/tarefa-automatica.response';

// De quantos em quantos minutos cada tarefa automática roda, para os cards do Dashboard (DOCUMENTACAO_FINANCEIRO.md §2.2).
@Injectable()
export class TarefaAutomaticaServiceFindAll {
  executar(): TarefaAutomaticaResponse[] {
    return Object.entries(intervalosDasTarefas()).map(
      ([chave, intervaloMinutos]) => ({ chave, intervaloMinutos }),
    );
  }
}
