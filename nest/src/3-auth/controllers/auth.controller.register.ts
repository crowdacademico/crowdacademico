import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { LIMITE_ENTRADA_POR_MINUTO } from '../constants/auth.constants';
import type { Request } from 'express';
import { AuthRequestRegister } from '../dto/request/auth.request-register';
import { AuthServiceRegister } from '../service/auth.service.register';
import { Publico } from '../../commons/auth/publico.decorator';

@Controller('auth')
export class AuthControllerRegister {
  constructor(private readonly service: AuthServiceRegister) {}

  // ThrottlerGuard aqui pelo mesmo motivo de POST /auth/login (ver auth.controller.login.ts): bcrypt.hash é
  // custoso de CPU, e criar conta é o tipo de endpoint público que atrai spam/automação sem exigir NADA antes
  // (nem uma conta válida). Mesmos números de login (5/60s produção, 30/60s dev): mesma categoria de endpoint,
  // mesmo motivo.
  //
  // Declara o próprio `@Throttle()`, sem depender do default do módulo (ver comentário completo em
  // auth.controller.login.ts): senão ficaria à mercê de outro `forRoot()` no processo.
  @Throttle(LIMITE_ENTRADA_POR_MINUTO)
  @UseGuards(ThrottlerGuard)
  @Post('cadastro')
  @Publico()
  cadastro(@Body() dto: AuthRequestRegister, @Req() request: Request) {
    return this.service.executar(
      dto,
      request.ip ?? request.socket.remoteAddress,
      request.headers['user-agent'],
    );
  }
}
