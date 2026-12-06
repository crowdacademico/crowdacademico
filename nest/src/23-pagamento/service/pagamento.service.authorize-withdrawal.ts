import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { decifrarChavePix } from '../../commons/seguranca/chave-pix-cifra.util';
import { telefoneSemCodigoDoPais } from '../util/pagamento.util.chave-pix';
import { type AutorizacaoSaqueDto } from '../dto/autorizacao-saque.dto';
import { type TipoChavePix } from '../ports/repasse-gateway.port';
import {
  type CabecalhosHttp,
  WEBHOOK_VERIFIER,
  type WebhookVerifierPort,
} from '../ports/webhook-verifier.port';

interface DadosAutorizacao {
  id_repasse: number;
  valor_liquido: string;
  tipo_chave: TipoChavePix;
  chave_criptografada: string;
}

// Duas representações da mesma chave Pix? CPF/CNPJ/telefone comparam só dígitos (telefone sem o +55 do país); e-mail e
// chave aleatória comparam em minúsculas. Cada provedor devolve a chave no formato que quiser; o que importa é ser a mesma.
export function chavesPixEquivalentes(
  tipo: TipoChavePix,
  nossa: string,
  deles: string,
): boolean {
  const normalizar = (valor: string): string => {
    if (tipo === 'email' || tipo === 'aleatoria') {
      return valor.trim().toLowerCase();
    }
    return tipo === 'telefone'
      ? telefoneSemCodigoDoPais(valor)
      : valor.replace(/\D/g, '');
  };
  return normalizar(nossa) === normalizar(deles);
}

// Validação de saque (DOCUMENTACAO_FINANCEIRO.md §8.5): o provedor pergunta antes de cada saída de dinheiro, e só
// se aprova a que casa com um repasse (valor líquido e chave Pix verificada) ou com uma devolução do sistema. Banco
// fora do ar = 503, e o provedor acaba cancelando, que é o lado seguro.
@Injectable()
export class PagamentoServiceAuthorizeWithdrawal {
  private readonly logger = new Logger(
    PagamentoServiceAuthorizeWithdrawal.name,
  );

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(WEBHOOK_VERIFIER) private readonly verificador: WebhookVerifierPort,
  ) {}

  async autorizar(
    provedor: string,
    cabecalhos: CabecalhosHttp,
    corpo: unknown,
  ): Promise<unknown> {
    if (provedor !== this.verificador.provedor) {
      throw new NotFoundException();
    }
    if (!this.verificador.verificarAutenticidadeSaque(cabecalhos)) {
      throw new UnauthorizedException();
    }

    const pedido = this.verificador.extrairAutorizacaoSaque(corpo);
    const motivoRecusa = await this.avaliar(pedido);
    if (motivoRecusa) {
      this.logger.warn(
        `Saque RECUSADO (${pedido.tipo}${pedido.idTransferencia ? ` ${pedido.idTransferencia}` : ''}): ${motivoRecusa}`,
      );
    }
    return this.verificador.montarRespostaAutorizacaoSaque(
      motivoRecusa === null,
      motivoRecusa ?? undefined,
    );
  }

  // null = aprovado; texto = motivo da recusa.
  private async avaliar(pedido: AutorizacaoSaqueDto): Promise<string | null> {
    if (pedido.tipo === 'estorno') {
      return this.avaliarEstorno(pedido);
    }
    if (pedido.tipo !== 'transferencia') {
      return 'Tipo de saque não reconhecido por esta aplicação.';
    }
    if (
      (!pedido.idTransferencia && !pedido.referenciaExterna) ||
      pedido.valor === undefined ||
      !pedido.chavePixDestino
    ) {
      return 'Pedido sem os dados necessários para conferência.';
    }

    let dados: DadosAutorizacao | undefined;
    try {
      const resultado = await this.pool.query<DadosAutorizacao>(
        'SELECT * FROM public.dados_autorizacao_repasse($1::varchar, $2::text, $3::text)',
        [
          this.verificador.provedor,
          pedido.idTransferencia ?? null,
          pedido.referenciaExterna ?? null,
        ],
      );
      dados = resultado.rows.at(0);
    } catch {
      throw new ServiceUnavailableException();
    }
    if (!dados) {
      return 'A transferência não corresponde a nenhum repasse em andamento.';
    }
    if (Math.abs(Number(dados.valor_liquido) - pedido.valor) > 0.005) {
      return 'O valor da transferência difere do valor do repasse.';
    }
    let chaveNossa: string;
    try {
      chaveNossa = decifrarChavePix(dados.chave_criptografada);
    } catch {
      return 'Chave de recebimento do repasse ilegível.';
    }
    if (
      !chavesPixEquivalentes(
        dados.tipo_chave,
        chaveNossa,
        pedido.chavePixDestino,
      )
    ) {
      return 'A chave Pix de destino difere da conta de recebimento do repasse.';
    }
    return null;
  }

  // Devolução de Pix: só aprova a que o próprio sistema mandou fazer (contribuição 'a_devolver' daquela cobrança, no
  // valor inteiro da contribuição). Qualquer outra devolução é recusada, como a transferência que não casa com repasse.
  private async avaliarEstorno(
    pedido: AutorizacaoSaqueDto,
  ): Promise<string | null> {
    if (!pedido.idCobranca || pedido.valor === undefined) {
      return 'Pedido de devolução sem os dados necessários para conferência.';
    }
    let dados: { id_contribuicao: number; valor: string } | undefined;
    try {
      const resultado = await this.pool.query<{
        id_contribuicao: number;
        valor: string;
      }>(
        'SELECT * FROM public.dados_autorizacao_estorno($1::varchar, $2::text)',
        [this.verificador.provedor, pedido.idCobranca],
      );
      dados = resultado.rows.at(0);
    } catch {
      throw new ServiceUnavailableException();
    }
    if (!dados) {
      return 'A devolução não corresponde a nenhuma contribuição a devolver.';
    }
    if (Math.abs(Number(dados.valor) - pedido.valor) > 0.005) {
      return 'O valor da devolução difere do valor da contribuição.';
    }
    return null;
  }
}
