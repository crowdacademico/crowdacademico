import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

// Global: não bloqueia nada, só preenche request.user quando há Bearer válido. Quem exige login é o
// AuthGuardRequireAuth. Roda antes do GlobalDbInterceptor, que usa request.user para montar a sessão.
@Injectable()
export class AuthGuardJwt implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const cabecalho = request.headers['authorization'];

    if (!cabecalho) {
      return true;
    }

    const [esquema, token] = cabecalho.split(' ');
    if (esquema !== 'Bearer' || !token) {
      throw new UnauthorizedException(
        'Cabeçalho Authorization mal formado (esperado "Bearer <token>").',
      );
    }

    try {
      const payload = this.jwtService.verify<{
        sub: number;
        sid: number;
        tp?: boolean;
      }>(token);
      request.user = {
        idUsuario: payload.sub,
        idSessao: payload.sid,
        termoPendente: payload.tp === true,
      };
      return true;
    } catch {
      // Token presente mas inválido/expirado - diferente de "sem token" (que
      // é anônimo válido), isso é sempre erro: cliente pensa que está
      // autenticado e não está.
      throw new UnauthorizedException('Token de acesso inválido ou expirado.');
    }
  }
}
