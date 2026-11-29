import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { formatarDataHoraBr } from '../util/auth.util.format-date-time';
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

    const db = this.database.getDb();
    // sessao tem policy USING(true): qualquer requisição enxerga qualquer linha; a segurança de verdade é o
    // bcrypt.compare abaixo, não a RLS.
    //
    // .forUpdate(): sem isso, duas renovações concorrentes com o MESMO refresh token (várias abas, ou uma tela que
    // dispara N buscas de uma vez com o token já vencido) leriam revogado_em = NULL AO MESMO TEMPO e as duas
    // fariam a rotação a partir do mesmo token. Cada requisição já roda dentro da própria transação
    // (GlobalDbInterceptor): FOR UPDATE trava esta linha até a 1ª transação terminar; a 2ª só lê DEPOIS, já vendo
    // a sessão trocada, e cai no intervalo de reuso abaixo.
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
    const suspensao = await this.authServiceLogin.buscarSuspensao(
      sessao.id_usuario,
    );
    if (suspensao.suspensoAte && suspensao.suspensoAte > new Date()) {
      throw new ForbiddenException(
        `Conta suspensa até ${formatarDataHoraBr(suspensao.suspensoAte)}\n\nMotivo: ${suspensao.motivoSuspensao}`,
      );
    }

    const { accessToken, refreshToken, aceitePendente, idSessao } =
      await this.authServiceLogin.emitirTokens(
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
          id_sessao_sucessora: idSessao,
        })
        .where('id_sessao', '=', sessao.id_sessao)
        .execute();
    }

    const usuario = await this.usuarioServiceFindOne.executar(
      sessao.id_usuario,
    );
    const papeis = await this.authServiceLogin.listarPapeis(sessao.id_usuario);
    const permissoes = await this.authServiceLogin.listarPermissoes(
      sessao.id_usuario,
    );

    return {
      accessToken,
      refreshToken,
      usuario,
      papeis,
      permissoes,
      aceitePendente,
    };
  }

  // Intervalo de reuso (28-11-2026, o "reuse interval" do Auth0). Um token trocado há menos de
  // PRAZO_CORRIDA_REUSO_MS volta a valer para uma renovação, em vez do 401, quando o sucessor que a troca criou
  // (sessao.id_sessao_sucessora) ainda está ativo. Cobre:
  //   - duas abas abertas juntas com o mesmo token guardado no navegador: a 1ª troca, a 2ª renova aqui;
  //   - a resposta da renovação que se perdeu porque a pessoa recarregou ou mudou de página no meio: o navegador
  //     ficou com o token velho e nenhuma aba tem o novo.
  // Antes, os dois casos deslogavam a pessoa (conferido com o Playwright em 28-11-2026).
  //
  // Exige o sucessor ATIVO: logout, "encerrar sessões", suspensão e exclusão revogam o sucessor, e aí o token velho
  // continua recusado, sem ressuscitar sessão encerrada de propósito. Só vale para sessão revogada pela rotação.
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
      .getDb()
      .selectFrom('sessao')
      .select('id_sessao')
      .where('id_sessao', '=', sessao.id_sessao_sucessora)
      .where('revogado_em', 'is', null)
      .where('expira_em', '>', new Date())
      .executeTakeFirst();
    return Boolean(sucessor);
  }

  // Detecção de reuso (padrão OWASP/Auth0 para rotação de refresh token). Um token já trocado por um novo só
  // volta a aparecer, FORA do intervalo de reuso, se alguém o copiou: ou o ladrão usou antes da pessoa, ou a
  // pessoa usou antes do ladrão. Não dá para saber qual dos dois é o ladrão, então TODAS as sessões da conta caem;
  // para voltar, precisa da senha.
  //
  // Só vale para sessão revogada pela rotação (`revogado_por_rotacao`): token de logout, de "encerrar sessão" ou
  // de suspensão que volta é aba antiga, não roubo. E só depois de PRAZO_CORRIDA_REUSO_MS: dentro dele, o token
  // velho com o sucessor encerrado de propósito (logout) é recusado, mas não derruba as outras sessões.
  //
  // Conexão própria do pool, fora da transação da requisição: o 401 que vem logo depois faz o GlobalDbInterceptor
  // dar ROLLBACK, o que desfaria a revogação (mesmo padrão do registrar_falha_login, auth.service.login.ts).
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
