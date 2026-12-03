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

  // Mesmo limite do login: bcrypt.hash custa CPU, e cadastro é rota pública sujeita a automação.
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
