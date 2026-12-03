import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { LIMITE_ENTRADA_POR_MINUTO } from '../constants/auth.constants';
import type { Request } from 'express';
import { AuthRequestLogin } from '../dto/request/auth.request-login';
import { AuthServiceLogin } from '../service/auth.service.login';
import { Publico } from '../../commons/auth/publico.decorator';

@Controller('auth')
export class AuthControllerLogin {
  constructor(private readonly service: AuthServiceLogin) {}

  // bcrypt é lento de propósito, então login sem limite derruba o servidor por CPU. O limite por IP protege o
  // servidor; o bloqueio por conta (limite_tentativas_login) não pega ataque espalhado por várias contas. Fora de
  // produção é mais folgado, para o "Entrar como" do dev. Rota sensível declara o próprio @Throttle (app.module.ts).
  @Throttle(LIMITE_ENTRADA_POR_MINUTO)
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @Publico()
  login(@Body() dto: AuthRequestLogin, @Req() request: Request) {
    return this.service.executar(
      dto,
      request.ip ?? request.socket.remoteAddress,
      request.headers['user-agent'],
    );
  }
}
