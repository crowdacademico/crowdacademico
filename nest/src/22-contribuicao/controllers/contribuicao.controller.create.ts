import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { Publico } from '../../commons/auth/publico.decorator';
import { SemTransacaoGlobal } from '../../commons/database/sem-transacao-global.decorator';
import { ContribuicaoRequestCreate } from '../dto/request/contribuicao.request-create';
import { ContribuicaoResponseCreate } from '../dto/response/contribuicao.response-create';
import { ContribuicaoServiceCreate } from '../service/contribuicao.service.create';

@Controller('contribuicao')
export class ContribuicaoControllerCreate {
  constructor(private readonly service: ContribuicaoServiceCreate) {}

  // @Publico(): contribuir não exige conta (RF-077); logado, contribui com o próprio id. @SemTransacaoGlobal(): espera
  // o gateway (DOCUMENTACAO_BACKEND.md §2.2-B). @Throttle por IP: cada chamada cria uma cobrança.
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'production' ? 10 : 60,
      ttl: 60_000,
    },
  })
  @UseGuards(ThrottlerGuard)
  @Post()
  @Publico()
  @SemTransacaoGlobal()
  criar(
    @Body() dto: ContribuicaoRequestCreate,
    @Req() request: Request,
  ): Promise<ContribuicaoResponseCreate> {
    return this.service.executar(
      dto,
      request.user,
      request.ip ?? request.socket.remoteAddress,
    );
  }
}
