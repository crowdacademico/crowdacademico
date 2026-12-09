import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import {
  MENSAGEM_GOOGLE_EMAIL_NAO_VERIFICADO,
  MENSAGEM_GOOGLE_SEM_CONTA,
} from '../constants/auth.constants';
import { AuthRequestGoogle } from '../dto/request/auth.request-google';
import { AuthResponseLogin } from '../dto/response/auth.response-login';
import { AuthResponseScheduledDeletion } from '../dto/response/auth.response-scheduled-deletion';
import { entrarComGoogleNoBanco } from '../util/auth.util.google-login';
import { AuthServiceGoogleToken } from './auth.service.google-token';
import { AuthServiceLogin } from './auth.service.login';

// Confere o ID token e exige email_verified; o banco decide a conta (entrar_com_google); depois valem as mesmas
// barreiras e a mesma sessão do login por senha. Conta nova volta com aceite pendente (RF-015).
@Injectable()
export class AuthServiceGoogle {
  constructor(
    private readonly database: DatabaseService,
    private readonly googleToken: AuthServiceGoogleToken,
    private readonly login: AuthServiceLogin,
  ) {}

  async executar(
    dto: AuthRequestGoogle,
    ip: string | undefined,
    userAgent: string | undefined,
  ): Promise<AuthResponseLogin | AuthResponseScheduledDeletion> {
    const dados = await this.googleToken.conferir(dto.credential);
    // Sem a confirmação do Google, o e-mail do token pode não ser da pessoa: entrar por ele abriria a conta de outra.
    if (!dados.emailVerificado) {
      throw new UnauthorizedException(MENSAGEM_GOOGLE_EMAIL_NAO_VERIFICADO);
    }

    const idUsuario = await entrarComGoogleNoBanco(
      this.database.obterBanco(),
      dados,
    );
    if (idUsuario === null) {
      // Prazo de carência: a conta que a própria pessoa excluiu, ainda dentro do prazo, oferece a
      // reativação, como no login por senha. O Google já confirmou que o e-mail é dela.
      const conta = await this.login.buscarExclusaoAgendada(
        dados.email,
        dados.sub,
      );
      if (conta) {
        await this.login.barrarContaImpedida(
          conta.id_usuario,
          conta.bloqueado_ate,
        );
        return this.login.responderExclusaoAgendada(
          conta,
          dto.reativar,
          ip,
          userAgent,
        );
      }
      throw new UnauthorizedException(MENSAGEM_GOOGLE_SEM_CONTA);
    }

    await this.login.barrarContaImpedida(idUsuario);
    return this.login.abrirSessao(idUsuario, ip, userAgent);
  }
}
