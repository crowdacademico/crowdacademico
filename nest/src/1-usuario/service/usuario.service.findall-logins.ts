import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { AutorizacaoService } from '../../commons/seguranca/autorizacao.service';
import { PERMISSOES_VER_USUARIOS } from '../constants/usuario.constants';
import { UsuarioResponseLoginHistory } from '../dto/response/usuario.response-login-history';

@Injectable()
export class UsuarioServiceFindAllLogins {
  constructor(
    private readonly database: DatabaseService,
    private readonly autorizacao: AutorizacaoService,
  ) {}

  // Mais recente primeiro. origem = 'login': sem o filtro, cada renovação do token entraria como um login novo.
  async executar(idUsuario: number): Promise<UsuarioResponseLoginHistory[]> {
    // `sessao` é lida por qualquer sessão (o refresh precisa achar o token antes de existir usuário atual), então
    // a RLS não protege o histórico de login: só o próprio usuário ou quem pode ver usuários.
    await this.autorizacao.exigirProprioOuPermissao(
      idUsuario,
      PERMISSOES_VER_USUARIOS,
      'Você só pode ver o seu próprio histórico de login.',
    );
    const linhas = await this.database
      .obterBanco()
      .selectFrom('sessao')
      .select(['criado_em'])
      .where('id_usuario', '=', idUsuario)
      .where('origem', '=', 'login')
      .orderBy('criado_em', 'desc')
      .execute();

    return linhas.map((linha) => ({ logadoEm: linha.criado_em }));
  }
}
