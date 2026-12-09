import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { AuthServiceLogin } from './auth.service.login';
import { DatabaseService } from '../../commons/database/database.service';
import { UsuarioServiceFindOne } from '../../1-usuario/service/usuario.service.findone';
import { AuthRequestRefreshToken } from '../dto/request/auth.request-refresh-token';
import { parseRefreshToken } from '../util/auth.util.refresh-token';
import { AuthResponseLogin } from '../dto/response/auth.response-login';

@Injectable()
export class AuthServiceRefresh {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly database: DatabaseService,
    private readonly authServiceLogin: AuthServiceLogin,
    private readonly usuarioServiceFindOne: UsuarioServiceFindOne,
  ) {}

  async executar(
    dto: AuthRequestRefreshToken,
    ip: string | undefined,
    userAgent: string | undefined,
  ): Promise<AuthResponseLogin> {
    const parseado = parseRefreshToken(dto.refreshToken);
    if (!parseado) {
      throw new UnauthorizedException('Sua sessão terminou. Entre de novo.');
    }

    const db = this.database.obterBanco();
    // sessao é USING(true): a segurança é o bcrypt.compare. forUpdate(): duas renovações com o mesmo token (várias
    // abas) não giram as duas; a segunda espera e cai no intervalo de reuso.
    const sessao = await db
      .selectFrom('sessao')
      .select([
        'id_sessao',
        'id_usuario',
        'refresh_token_hash',
        'expira_em',
        'revogado_em',
        'revogado_por_rotacao',
        'id_sessao_sucessora',
      ])
      .where('id_sessao', '=', parseado.idSessao)
      .forUpdate()
      .executeTakeFirst();

    if (!sessao || sessao.expira_em < new Date()) {
      throw new UnauthorizedException('Sua sessão terminou. Entre de novo.');
    }

    // O segredo é conferido ANTES de olhar a revogação: sem isso, quem só adivinhasse um id de sessão conseguiria
    // disparar a detecção de reuso abaixo e derrubar as sessões de outra pessoa.
    const segredoValido = await bcrypt.compare(
      parseado.segredo,
      sessao.refresh_token_hash,
    );
    if (!segredoValido) {
      throw new UnauthorizedException('Sua sessão terminou. Entre de novo.');
    }

    // Sessão já revogada: só renova de novo dentro do intervalo de reuso (ver dentroDoIntervaloDeReuso). Fora
    // dele, é aba antiga (logout, encerrar sessões, suspensão) ou token copiado (detecção de reuso).
    if (
      sessao.revogado_em !== null &&
      !(await this.dentroDoIntervaloDeReuso(sessao))
    ) {
      await this.detectarReuso(sessao);
      throw new UnauthorizedException('Sua sessão terminou. Entre de novo.');
    }

    // A conta precisa continuar podendo entrar: excluída ou suspensa não renova (a suspensão e a exclusão já
    // encerram as sessões no banco; isto cobre qualquer sessão que tenha escapado). Sobra só o token de acesso
    // de até 15 minutos que já estava na mão, caso-limite aceito (é o padrão de mercado para JWT).
    const conta = await db
      .selectFrom('usuario')
      .select('id_usuario')
      .where('id_usuario', '=', sessao.id_usuario)
      .where('deletado', '=', false)
      .executeTakeFirst();
    if (!conta) {
      throw new UnauthorizedException(
        'Sessão encerrada: esta conta não existe mais.',
      );
    }
    await this.authServiceLogin.barrarSuspensao(sessao.id_usuario);

    const tokens = await this.authServiceLogin.emitirTokens(
      sessao.id_usuario,
      ip,
      userAgent,
      'refresh',
    );

    // Rotação: revoga a sessão usada e grava qual sessão a substituiu (a linhagem que o intervalo de reuso
    // confere). Impede reuso do mesmo refresh token depois de consumido: se alguém roubar um token já usado, fora
    // do intervalo ele não vale mais nada. Numa renovação DENTRO do intervalo a sessão já está revogada: a data e
    // o sucessor ficam os da primeira troca, para o intervalo contar dela e não se estender a cada aba.
    if (sessao.revogado_em === null) {
      await db
        .updateTable('sessao')
        .set({
          revogado_em: new Date(),
          revogado_por_rotacao: true,
          id_sessao_sucessora: tokens.idSessao,
        })
        .where('id_sessao', '=', sessao.id_sessao)
        .execute();
    }

    const usuario = await this.usuarioServiceFindOne.executar(
      sessao.id_usuario,
    );
    return this.authServiceLogin.respostaDeSessao(usuario, tokens);
  }

  // Intervalo de reuso (o "reuse interval" do Auth0): um token trocado há menos de PRAZO_CORRIDA_REUSO_MS ainda renova
  // se a sucessora (sessao.id_sessao_sucessora) estiver ativa. Cobre duas abas juntas e a resposta perdida num F5;
  // logout, suspensão e exclusão revogam a sucessora, e o token velho continua recusado.
  private async dentroDoIntervaloDeReuso(sessao: {
    revogado_em: Date | null;
    revogado_por_rotacao: boolean;
    id_sessao_sucessora: number | null;
  }): Promise<boolean> {
    if (
      !sessao.revogado_por_rotacao ||
      sessao.revogado_em === null ||
      sessao.id_sessao_sucessora === null ||
      Date.now() - sessao.revogado_em.getTime() >= PRAZO_CORRIDA_REUSO_MS
    ) {
      return false;
    }
    const sucessor = await this.database
      .obterBanco()
      .selectFrom('sessao')
      .select('id_sessao')
      .where('id_sessao', '=', sessao.id_sessao_sucessora)
      .where('revogado_em', 'is', null)
      .where('expira_em', '>', new Date())
      .executeTakeFirst();
    return Boolean(sucessor);
  }

  // Detecção de reuso (OWASP): token já girado que volta fora do intervalo foi copiado, e todas as sessões da conta
  // caem. Só vale para revogação por rotação. Conexão própria, para o ROLLBACK do 401 não desfazer a revogação.
  private async detectarReuso(sessao: {
    id_usuario: number;
    revogado_em: Date | null;
    revogado_por_rotacao: boolean;
  }): Promise<void> {
    if (!sessao.revogado_por_rotacao || sessao.revogado_em === null) return;
    if (Date.now() - sessao.revogado_em.getTime() < PRAZO_CORRIDA_REUSO_MS) {
      return;
    }
    await this.pool.query(
      'UPDATE sessao SET revogado_em = NOW() WHERE id_usuario = $1 AND revogado_em IS NULL',
      [sessao.id_usuario],
    );
  }
}

// Intervalo de reuso: por este tempo depois da troca, o token velho ainda renova (com o sucessor ativo) e não é
// tratado como roubo.
const PRAZO_CORRIDA_REUSO_MS = 60_000;
