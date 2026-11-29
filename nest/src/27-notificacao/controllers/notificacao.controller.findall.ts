import { Controller, Get, Query } from '@nestjs/common';
import { NotificacaoRequestList } from '../dto/request/notificacao.request-list';
import { NotificacaoServiceFindAll } from '../service/notificacao.service.findall';

// Aba Notificações do Dashboard. Exige notificacao_processar.
@Controller('notificacao')
export class NotificacaoControllerFindAll {
  constructor(private readonly service: NotificacaoServiceFindAll) {}

  @Get()
  listar(@Query() query: NotificacaoRequestList) {
    return this.service.executar(query);
  }
}
