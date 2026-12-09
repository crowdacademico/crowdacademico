import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { AutorizacaoService } from '../../commons/seguranca/autorizacao.service';
import { AuthServiceEmailVerification } from './auth.service.email-verification';

const PERMISSAO = 'verificacao_email_reenviar';

// Suporte reenvia o e-mail de confirmar a conta de outra pessoa (o link sumiu, venceu, caiu no spam): sai um link novo
// (AuthServiceEmailVerification.reemitir). Conta já confirmada ou excluída não recebe.
@Injectable()
export class AuthServiceResendVerification {
  constructor(
    private readonly database: DatabaseService,
    private readonly autorizacao: AutorizacaoService,
    private readonly verificacaoEmail: AuthServiceEmailVerification,
  ) {}

  async executar(idUsuario: number): Promise<void> {
    await this.autorizacao.exigirPermissao(
      PERMISSAO,
      'Sem permissão para reenviar o e-mail de verificação.',
    );
    const usuario = await this.database
      .obterBanco()
      .selectFrom('usuario')
      .select(['email_verificado', 'deletado'])
      .where('id_usuario', '=', idUsuario)
      .executeTakeFirst();
    if (!usuario || usuario.deletado) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    if (usuario.email_verificado) {
      throw new ConflictException('Este e-mail já foi confirmado.');
    }
    await this.verificacaoEmail.reemitir(idUsuario);
  }
}
