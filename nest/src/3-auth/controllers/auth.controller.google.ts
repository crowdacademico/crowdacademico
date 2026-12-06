import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { LIMITE_ENTRADA_POR_MINUTO } from '../constants/auth.constants';
import type { Request } from 'express';
import { Publico } from '../../commons/auth/publico.decorator';
import { AuthRequestGoogle } from '../dto/request/auth.request-google';
import { AuthServiceGoogle } from '../service/auth.service.google';

@Controller('auth')
export class AuthControllerGoogle {
  constructor(private readonly service: AuthServiceGoogle) {}

  // Mesmo limite por IP do POST /auth/login (ver o comentário de lá): rota pública que abre sessão e consulta o Google.
  @Throttle(LIMITE_ENTRADA_POR_MINUTO)
  @UseGuards(ThrottlerGuard)
  @Post('google')
  @Publico()
  entrar(@Body() dto: AuthRequestGoogle, @Req() request: Request) {
    return this.service.executar(
      dto,
      request.ip ?? request.socket.remoteAddress,
      request.headers['user-agent'],
    );
  }
}
