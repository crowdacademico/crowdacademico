import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { CHAVE_LIBERADO_COM_TERMO_PENDENTE } from '../../commons/auth/liberado-com-termo-pendente.decorator';
import { CHAVE_ROTA_PUBLICA } from '../../commons/auth/publico.decorator';

// Código do 403 de "aceite pendente" (RF-015): a tela reconhece por ele, não pelo texto.
export const CODIGO_TERMO_PENDENTE = 'TERMO_PENDENTE';

// O 403 de quem tem versão nova do Termo de Uso para aceitar (RF-015). Também usado pela rota pública de contribuir,
// onde este guard não barra.
export function erroTermoPendente(): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    codigo: CODIGO_TERMO_PENDENTE,
    message:
      'Há uma versão nova do Termo de Uso. Leia e aceite para continuar usando a plataforma.',
  });
}

// Global: toda rota exige login, menos as @Publico(), então rota nova nasce fechada. Permissão é da RLS
// (tem_permissao, DOCUMENTACAO_BD.md [03-B]); este guard só barra quem chega sem sessão (401).
@Injectable()
export class AuthGuardRequireAuth implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const publica = this.reflector.getAllAndOverride<boolean>(
      CHAVE_ROTA_PUBLICA,
      [context.getHandler(), context.getClass()],
    );
    if (publica) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.user) {
      // A mensagem fala em "logado", não em "administrador": quem já está logado mas sem a permissão certa nunca
      // cai aqui, cai num 403 vindo da RLS.
      throw new UnauthorizedException(
        'Você precisa estar logado para fazer isso.',
      );
    }
    // RF-015: com a versão nova do Termo de Uso pendente, só as rotas marcadas @LiberadoComTermoPendente() (ler,
    // aceitar, sair). `codigo` estável para a tela saber que é isto, e não falta de permissão.
    if (
      request.user.termoPendente &&
      !this.reflector.getAllAndOverride<boolean>(
        CHAVE_LIBERADO_COM_TERMO_PENDENTE,
        [context.getHandler(), context.getClass()],
      )
    ) {
      throw erroTermoPendente();
    }
    return true;
  }
}
