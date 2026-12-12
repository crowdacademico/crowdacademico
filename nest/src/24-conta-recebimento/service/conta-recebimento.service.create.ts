import {
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { executarTransacaoCurta } from '../../commons/database/transacao-curta.util';
import { cifrarChavePix } from '../../commons/seguranca/chave-pix-cifra.util';
import { decifrarCpf } from '../../commons/seguranca/cpf-cifra.util';
import { GatewayPagamentoErro } from '../../23-pagamento/ports/erro-gateway-pagamento';
import { type ResultadoConsultaChavePix } from '../../23-pagamento/dto/resultado-chave-pix.dto';
import {
  REPASSE_GATEWAY,
  type RepasseGatewayPort,
} from '../../23-pagamento/ports/repasse-gateway.port';
import {
  MENSAGEM_CHAVE_DE_OUTRA_PESSOA,
  MENSAGEM_CHAVE_NAO_ENCONTRADA,
  MENSAGEM_DICT_INDISPONIVEL,
  MENSAGEM_SO_PESQUISADOR,
} from '../constants/conta-recebimento.constants';
import {
  ContaRecebimentoConverter,
  type LinhaChavePix,
} from '../dto/converter/conta-recebimento.converter';
import { ContaRecebimentoRequestCreate } from '../dto/request/conta-recebimento.request-create';
import { ContaRecebimentoResponse } from '../dto/response/conta-recebimento.response';
import {
  documentosCompativeis,
  normalizarChavePix,
} from '../util/conta-recebimento.util.pix-key';

// Cadastra ou troca a chave Pix do repasse: lê o CPF do perfil (sem perfil, 403), consulta o DICT fora de transação
// e exige que o titular seja esse CPF (senão 422). Se o provedor não informa o documento, a chave fica não
// verificada e o repasse não a usa. A chave é gravada cifrada.
@Injectable()
export class ContaRecebimentoServiceCreate {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(REPASSE_GATEWAY) private readonly gateway: RepasseGatewayPort,
  ) {}

  async executar(
    dto: ContaRecebimentoRequestCreate,
    idUsuario: number,
  ): Promise<ContaRecebimentoResponse | null> {
    const chave = normalizarChavePix(dto.tipoChave, dto.chave);
    const cpfPessoa = await this.lerCpfDoPesquisador(idUsuario);

    let consulta: ResultadoConsultaChavePix;
    try {
      consulta = await this.gateway.consultarChavePix({
        tipoChave: dto.tipoChave,
        chave,
      });
    } catch (erro) {
      if (erro instanceof GatewayPagamentoErro) {
        throw new ServiceUnavailableException(MENSAGEM_DICT_INDISPONIVEL);
      }
      throw erro;
    }
    if (!consulta.existe) {
      throw new UnprocessableEntityException(
        consulta.motivoNaoEncontrada ?? MENSAGEM_CHAVE_NAO_ENCONTRADA,
      );
    }
    if (
      consulta.documentoTitular &&
      !documentosCompativeis(cpfPessoa, consulta.documentoTitular)
    ) {
      throw new UnprocessableEntityException(MENSAGEM_CHAVE_DE_OUTRA_PESSOA);
    }
    const verificada = Boolean(consulta.documentoTitular);

    const linha = await executarTransacaoCurta(
      this.pool,
      { idUsuario },
      async (client) => {
        const resultado = await client.query<LinhaChavePix>(
          `UPDATE perfil_pesquisador
           SET tipo_chave_pix = $2::tipo_chave_pix, chave_pix_criptografada = $3,
               chave_pix_verificada_em = CASE WHEN $4::boolean THEN NOW() END
           WHERE id_usuario = $1
           RETURNING tipo_chave_pix, chave_pix_criptografada, chave_pix_verificada_em`,
          [idUsuario, dto.tipoChave, cifrarChavePix(chave), verificada],
        );
        return resultado.rows[0];
      },
    );
    return ContaRecebimentoConverter.paraResponseDto(linha);
  }

  // CPF só dígitos. Sem perfil de pesquisador, 403 antes de consultar o provedor.
  private async lerCpfDoPesquisador(idUsuario: number): Promise<string> {
    const cifrado = await executarTransacaoCurta(
      this.pool,
      { idUsuario },
      async (client) => {
        const resultado = await client.query<{ cpf_criptografado: string }>(
          'SELECT cpf_criptografado FROM perfil_pesquisador WHERE id_usuario = $1',
          [idUsuario],
        );
        return (resultado.rows[0] as { cpf_criptografado: string } | undefined)
          ?.cpf_criptografado;
      },
    );
    if (!cifrado) {
      throw new ForbiddenException(MENSAGEM_SO_PESQUISADOR);
    }
    return decifrarCpf(cifrado);
  }
}
