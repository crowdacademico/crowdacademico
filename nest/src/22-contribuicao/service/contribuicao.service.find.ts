import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { executarTransacaoCurta } from '../../commons/database/transacao-curta.util';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';
import type { ResultadoCobranca } from '../../23-pagamento/dto/resultado-cobranca.dto';
import {
  COBRANCA_GATEWAY,
  type CobrancaGatewayPort,
} from '../../23-pagamento/ports/cobranca-gateway.port';
import {
  MENSAGEM_NAO_AGUARDA_PAGAMENTO,
  MENSAGEM_PAGAMENTO_NAO_REABERTO,
  calcularExpiracaoPix,
} from '../constants/contribuicao.constants';
import {
  ContribuicaoConverter,
  type LinhaContribuicao,
} from '../dto/converter/contribuicao.converter';
import { ContribuicaoResponseCreate } from '../dto/response/contribuicao.response-create';
import { ContribuicaoResponseFind } from '../dto/response/contribuicao.response-find';

interface LinhaPagamento extends LinhaContribuicao {
  provedor: string;
  id_transacao_api: string | null;
  data_fim: Date | null;
  validade_horas: string;
}

interface LinhaSituacao {
  id_contribuicao: number;
  id_campanha: number;
  valor: string;
  meio_pagamento: string;
  status: string;
  criado_em: Date;
  termo_versao: string | null;
  termo_aceito_em: Date | null;
}

// Com conta, consulta pelo login; sem conta, pelo X-Token-Sessao, nunca só pelo id (impede enumerar). A RLS decide,
// e contribuição de outra pessoa dá o mesmo 404 da inexistente.
@Injectable()
export class ContribuicaoServiceFind {
  private readonly logger = new Logger(ContribuicaoServiceFind.name);

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(COBRANCA_GATEWAY) private readonly gateway: CobrancaGatewayPort,
  ) {}

  async executar(
    idContribuicao: number,
    usuario: UsuarioAutenticado | undefined,
    tokenSessao: string | undefined,
  ): Promise<ContribuicaoResponseFind> {
    const linha = await executarTransacaoCurta<LinhaSituacao | undefined>(
      this.pool,
      { idUsuario: usuario?.idUsuario, tokenSessao },
      async (client) => {
        const resultado = await client.query<LinhaSituacao>(
          `SELECT c.id_contribuicao, c.id_campanha, c.valor, c.meio_pagamento, c.status, c.criado_em,
                  t.versao AS termo_versao, a.aceito_em AS termo_aceito_em
           FROM contribuicao c
           LEFT JOIN aceite_termo_contribuicao a ON a.id_contribuicao = c.id_contribuicao
           LEFT JOIN termos_de_uso t ON t.id_termo = a.id_termo
           WHERE c.id_contribuicao = $1`,
          [idContribuicao],
        );
        return resultado.rows[0];
      },
    );
    if (!linha) {
      throw new NotFoundException('Contribuição não encontrada.');
    }
    return {
      idContribuicao: linha.id_contribuicao,
      idCampanha: linha.id_campanha,
      valor: Number(linha.valor),
      meioPagamento: linha.meio_pagamento,
      status: linha.status,
      criadoEm: linha.criado_em,
      termoAceito:
        linha.termo_versao && linha.termo_aceito_em
          ? { versao: linha.termo_versao, aceitoEm: linha.termo_aceito_em }
          : null,
    };
  }

  // Os dados para pagar uma contribuição pendente da própria conta (a mesma cobrança, nunca outra). O filtro por
  // id_usuario é além da RLS, que deixa a equipe ver contribuição alheia.
  async buscarPagamento(
    idContribuicao: number,
    idUsuario: number,
  ): Promise<ContribuicaoResponseCreate> {
    const linha = await executarTransacaoCurta<LinhaPagamento | undefined>(
      this.pool,
      { idUsuario },
      async (client) => {
        const resultado = await client.query<LinhaPagamento>(
          `SELECT c.id_contribuicao, c.id_campanha, c.valor, c.taxa_pagamento, c.meio_pagamento, c.status,
                  c.token_sessao, c.criado_em, c.provedor, c.id_transacao_api, ca.data_fim,
                  CASE WHEN c.meio_pagamento = 'boleto'
                       THEN public.config_numero('boleto_vencimento_dias', 3) * 24
                       ELSE public.config_numero('pix_validade_horas', 24) END AS validade_horas
           FROM contribuicao c
           LEFT JOIN campanha ca ON ca.id_campanha = c.id_campanha
           WHERE c.id_contribuicao = $1 AND c.id_usuario = $2`,
          [idContribuicao, idUsuario],
        );
        return resultado.rows[0];
      },
    );
    if (!linha) {
      throw new NotFoundException('Contribuição não encontrada.');
    }
    const expiraEm = calcularExpiracaoPix(
      linha.data_fim,
      Number(linha.validade_horas),
      linha.criado_em,
    );
    if (
      linha.status !== 'pendente' ||
      !linha.id_transacao_api ||
      linha.provedor !== this.gateway.provedor ||
      expiraEm.getTime() <= Date.now()
    ) {
      throw new ConflictException(MENSAGEM_NAO_AGUARDA_PAGAMENTO);
    }

    let cobranca: ResultadoCobranca;
    try {
      cobranca = await this.gateway.consultarCobranca(
        linha.id_transacao_api,
        expiraEm,
      );
    } catch (erro) {
      this.logger.warn(
        `Não foi possível reabrir o pagamento da contribuição ${idContribuicao}: ${mensagemDoErro(erro)}`,
      );
      throw new BadGatewayException(MENSAGEM_PAGAMENTO_NAO_REABERTO);
    }
    // Paga ou vencida no provedor, com o aviso ainda a caminho: não mostra um QR que não vale mais.
    if (cobranca.status !== 'pendente') {
      throw new ConflictException(MENSAGEM_NAO_AGUARDA_PAGAMENTO);
    }
    return ContribuicaoConverter.paraResponseCreate(linha, cobranca);
  }
}
