import { tokensIguais } from '../../../commons/seguranca/tokens-iguais.util';
import { EventoPagamentoDto } from '../../dto/evento-pagamento.dto';
import { AutorizacaoSaqueDto } from '../../dto/autorizacao-saque.dto';
import { GatewayPagamentoErro } from '../../ports/erro-gateway-pagamento';
import {
  ResultadoCobranca,
  ResultadoEstorno,
} from '../../dto/resultado-cobranca.dto';
import { ResultadoConsultaChavePix } from '../../dto/resultado-chave-pix.dto';
import { ResultadoRepasse } from '../../dto/resultado-repasse.dto';
import {
  CobrancaGatewayPort,
  CriarCobrancaParams,
} from '../../ports/cobranca-gateway.port';
import {
  RepasseGatewayPort,
  TransferirParams,
} from '../../ports/repasse-gateway.port';
import {
  CabecalhosHttp,
  WebhookVerifierPort,
} from '../../ports/webhook-verifier.port';

// Gateway de mentira em memória, sem rede, com as três portas: testa ponta a ponta sem credencial e reproduz webhook
// tardio ou repetido. Em desenvolvimento, FakeGatewayPersistencia guarda o estado num arquivo local. Proibido em
// produção (PagamentoModule recusa subir).

export const NOME_PROVEDOR_FAKE = 'fake';
export const CABECALHO_TOKEN_FAKE = 'x-fake-token';
export const TOKEN_WEBHOOK_FAKE_PADRAO = 'token-webhook-fake';

// O que o Fake "manda" no webhook. Formato próprio do Fake, de propósito diferente do EventoPagamentoDto: assim
// extrairEvento() faz de verdade o trabalho de tradução que o adapter real fará.
export interface PayloadWebhookFake {
  id: string;
  event: string;
  payment?: { id: string };
  transfer?: { id: string };
}

interface CobrancaFake extends ResultadoCobranca {
  chaveIdempotencia: string;
  estornosPorChave: Map<string, ResultadoEstorno>;
}

interface RepasseFake extends ResultadoRepasse {
  chaveIdempotencia: string;
}

type OuvinteWebhook = (payload: PayloadWebhookFake) => void;

// O que o Fake sabe, em formato que vira JSON (Map vira lista de pares; datas viram texto e voltam a ser Date).
export interface EstadoFake {
  marca: string;
  contadores: { cobranca: number; repasse: number; evento: number };
  cobrancas: (Omit<CobrancaFake, 'estornosPorChave'> & {
    estornosPorChave: [string, ResultadoEstorno][];
  })[];
  cobrancaPorChave: [string, string][];
  repasses: RepasseFake[];
  repassePorChave: [string, string][];
  chavesPix: [string, { documento?: string; nome?: string }][];
  eventos: PayloadWebhookFake[];
}

const arredondar2 = (n: number): number => Math.round(n * 100) / 100;

const TIPOS_EVENTO: Record<string, EventoPagamentoDto['tipoEvento']> = {
  FAKE_PAYMENT_CONFIRMED: 'cobranca_confirmada',
  // Cartão: o dinheiro foi liberado (no Asaas, PAYMENT_RECEIVED cerca de 30 dias depois da confirmação).
  FAKE_PAYMENT_RECEIVED: 'cobranca_confirmada',
  FAKE_PAYMENT_EXPIRED: 'cobranca_expirada',
  FAKE_PAYMENT_REFUNDED: 'cobranca_estornada',
  FAKE_TRANSFER_DONE: 'repasse_concluido',
  FAKE_TRANSFER_FAILED: 'repasse_falhou',
};

export class FakeGatewayAdapter
  implements CobrancaGatewayPort, RepasseGatewayPort, WebhookVerifierPort
{
  readonly provedor = NOME_PROVEDOR_FAKE;

  private readonly cobrancas = new Map<string, CobrancaFake>();
  private readonly cobrancaPorChave = new Map<string, string>();
  private readonly repasses = new Map<string, RepasseFake>();
  private readonly repassePorChave = new Map<string, string>();
  private readonly chavesPix = new Map<
    string,
    { documento?: string; nome?: string }
  >();
  private readonly ouvintes: OuvinteWebhook[] = [];
  private readonly ouvintesMudanca: (() => void)[] = [];
  private readonly eventos: PayloadWebhookFake[] = [];
  // Marca de cada memória nova, no meio dos ids (fake_pay_<marca>_000001): uma memória que recomeça do zero num banco
  // já usado nunca repete um id que ele guarda. Volta junto com o estado salvo, então reiniciar não troca a marca.
  private marca = Date.now().toString(36);
  private contadorCobranca = 0;
  private contadorRepasse = 0;
  private contadorEvento = 0;

  // ------------------------------------------------------------------------------------------------------------
  // Controles de teste (não fazem parte de nenhuma porta)
  // ------------------------------------------------------------------------------------------------------------

  // Quem quiser "receber" os webhooks do Fake (os testes plugam o handler aqui).
  aoEmitirEvento(ouvinte: OuvinteWebhook): void {
    this.ouvintes.push(ouvinte);
  }

  // Chamado depois de toda mudança de estado (a persistência em arquivo se pluga aqui).
  aoMudar(ouvinte: () => void): void {
    this.ouvintesMudanca.push(ouvinte);
  }

  exportarEstado(): EstadoFake {
    return {
      marca: this.marca,
      contadores: {
        cobranca: this.contadorCobranca,
        repasse: this.contadorRepasse,
        evento: this.contadorEvento,
      },
      cobrancas: [...this.cobrancas.values()].map((cobranca) => ({
        ...cobranca,
        estornosPorChave: [...cobranca.estornosPorChave.entries()],
      })),
      cobrancaPorChave: [...this.cobrancaPorChave.entries()],
      repasses: [...this.repasses.values()],
      repassePorChave: [...this.repassePorChave.entries()],
      chavesPix: [...this.chavesPix.entries()],
      eventos: [...this.eventos],
    };
  }

  // Troca todo o estado pelo salvo (só ao subir, antes de qualquer cobrança nova).
  importarEstado(estado: EstadoFake): void {
    this.marca = estado.marca;
    this.contadorCobranca = estado.contadores.cobranca;
    this.contadorRepasse = estado.contadores.repasse;
    this.contadorEvento = estado.contadores.evento;
    this.cobrancas.clear();
    for (const cobrancaSalva of estado.cobrancas) {
      const cobranca: CobrancaFake = {
        ...cobrancaSalva,
        estornosPorChave: new Map(cobrancaSalva.estornosPorChave),
      };
      if (cobranca.pix) {
        cobranca.pix = {
          ...cobranca.pix,
          expiraEm: new Date(cobranca.pix.expiraEm),
        };
      }
      if (cobranca.boleto) {
        cobranca.boleto = {
          ...cobranca.boleto,
          venceEm: new Date(cobranca.boleto.venceEm),
        };
      }
      this.cobrancas.set(cobrancaSalva.idCobranca, cobranca);
    }
    this.repasses.clear();
    for (const repasse of estado.repasses)
      this.repasses.set(repasse.idTransferencia, repasse);
    this.trocarMapa(this.cobrancaPorChave, estado.cobrancaPorChave);
    this.trocarMapa(this.repassePorChave, estado.repassePorChave);
    this.trocarMapa(this.chavesPix, estado.chavesPix);
    this.eventos.length = 0;
    this.eventos.push(...estado.eventos);
  }

  get quantidadeCobrancas(): number {
    return this.cobrancas.size;
  }

  get eventosEmitidos(): readonly PayloadWebhookFake[] {
    return this.eventos;
  }

  // Webhook DUPLICADO: reenvia o mesmo evento, com o mesmo id, como um gateway real faz quando não recebe o 200 a
  // tempo. Quem recebe tem que tratar sem reprocessar (UNIQUE de evento_pagamento).
  reenviarEvento(idEventoExterno: string): void {
    const original = this.eventos.find((e) => e.id === idEventoExterno);
    if (!original) {
      throw new Error(`Evento fake inexistente: ${idEventoExterno}`);
    }
    this.notificar(original);
  }

  // Cobranças que ainda esperam pagamento (o pagamento automático da T5 paga todas, uma por uma).
  cobrancasPendentes(): string[] {
    return [...this.cobrancas.values()]
      .filter((c) => c.status === 'pendente')
      .map((c) => c.idCobranca);
  }

  // Confirmação manual (ou a automática, se atrasoConfirmacaoMs foi informado). Idempotente: confirmar duas vezes
  // não emite dois eventos.
  confirmarCobranca(idCobranca: string): void {
    const cobranca = this.obterCobranca(idCobranca);
    if (cobranca.status !== 'pendente') return;
    cobranca.status = 'confirmada';
    // Pix e boleto: o dinheiro já está disponível. Cartão: só quando liberarCobranca() for chamado.
    cobranca.dinheiroLiberado = cobranca.meioPagamento !== 'cartao_credito';
    this.emitir('FAKE_PAYMENT_CONFIRMED', { payment: { id: idCobranca } });
  }

  // Cartão: o provedor libera o dinheiro (no Asaas, cerca de 30 dias depois do pagamento). Idempotente.
  liberarCobranca(idCobranca: string): void {
    const cobranca = this.obterCobranca(idCobranca);
    if (cobranca.status !== 'confirmada' || cobranca.dinheiroLiberado) return;
    cobranca.dinheiroLiberado = true;
    this.emitir('FAKE_PAYMENT_RECEIVED', { payment: { id: idCobranca } });
  }

  // Cancela uma cobrança aberta (a mesma coisa de expirar, sem emitir evento: quem cancela é o próprio sistema).
  // O provedor de teste não tem tarifa própria: os parâmetros de configuracoes ficam como estão.
  consultarTarifas(): Promise<null> {
    return Promise.resolve(null);
  }

  // Saúde: o provedor de teste está sempre "conectado" (vive dentro do Nest).
  verificarConexao(): Promise<{ ambiente: 'teste'; saldo: null }> {
    return Promise.resolve({ ambiente: 'teste', saldo: null });
  }

  cancelarCobranca(idCobranca: string): Promise<void> {
    const cobranca = this.cobrancas.get(idCobranca);
    if (!cobranca) {
      return Promise.reject(
        new GatewayPagamentoErro(
          'NAO_ENCONTRADO',
          'Cobrança não encontrada.',
          false,
          404,
        ),
      );
    }
    if (cobranca.status === 'pendente') {
      cobranca.status = 'expirada';
      this.mudou();
      return Promise.resolve();
    }
    if (cobranca.status === 'expirada') return Promise.resolve();
    return Promise.reject(
      new GatewayPagamentoErro(
        'RECUSADO',
        'A cobrança não pode mais ser cancelada.',
        false,
        400,
      ),
    );
  }

  expirarCobranca(idCobranca: string): void {
    const cobranca = this.obterCobranca(idCobranca);
    if (cobranca.status !== 'pendente') return;
    cobranca.status = 'expirada';
    this.emitir('FAKE_PAYMENT_EXPIRED', { payment: { id: idCobranca } });
  }

  concluirTransferencia(idTransferencia: string, falhou = false): void {
    const repasse = this.obterRepasse(idTransferencia);
    if (repasse.status !== 'processando') return;
    if (falhou) {
      repasse.status = 'erro';
      repasse.motivoFalha = 'Falha simulada pelo FakeGatewayAdapter';
      this.emitir('FAKE_TRANSFER_FAILED', {
        transfer: { id: idTransferencia },
      });
    } else {
      repasse.status = 'concluido';
      this.emitir('FAKE_TRANSFER_DONE', { transfer: { id: idTransferencia } });
    }
  }

  // ------------------------------------------------------------------------------------------------------------
  // CobrancaGatewayPort
  // ------------------------------------------------------------------------------------------------------------

  criarCobranca(params: CriarCobrancaParams): Promise<ResultadoCobranca> {
    // Idempotência: mesma chave devolve a MESMA cobrança, sem criar outra.
    const idExistente = this.cobrancaPorChave.get(params.chaveIdempotencia);
    if (idExistente) {
      return Promise.resolve(this.copiaCobranca(idExistente));
    }

    if (!(params.valor > 0)) {
      return Promise.reject(
        new GatewayPagamentoErro(
          'RECUSADO',
          'Valor da cobrança precisa ser maior que zero.',
          false,
          400,
        ),
      );
    }

    const idCobranca = this.proximoIdCobranca();

    const cobranca: CobrancaFake = {
      idCobranca,
      status: 'pendente',
      meioPagamento: params.meioPagamento,
      valor: arredondar2(params.valor),
      valorEstornado: 0,
      chaveIdempotencia: params.chaveIdempotencia,
      estornosPorChave: new Map(),
    };
    // Pix e cartão têm "página de pagamento", como no Asaas. O domínio fake.local não existe: a área pública reconhece
    // e, em vez de sair do site, vai direto à tela de acompanhamento (o pagamento de mentira é feito pela T5).
    if (
      params.meioPagamento === 'cartao_credito' ||
      params.meioPagamento === 'pix'
    ) {
      cobranca.linkPagamento = `https://fake.local/pagar/${idCobranca}`;
    }
    if (params.meioPagamento === 'boleto') {
      cobranca.boleto = {
        link: `https://fake.local/boleto/${idCobranca}`,
        linhaDigitavel: `00190.00009 FAKE ${idCobranca}`,
        venceEm: params.expiraEm,
      };
    }
    if (params.meioPagamento === 'pix') {
      cobranca.pix = {
        copiaECola: `00020126FAKE${idCobranca}`,
        qrCodeBase64: Buffer.from(`QR:${idCobranca}`).toString('base64'),
        expiraEm: params.expiraEm,
      };
    }
    if (params.split) {
      cobranca.idSplit = `fake_split_${idCobranca}`;
    }

    this.cobrancas.set(idCobranca, cobranca);
    this.cobrancaPorChave.set(params.chaveIdempotencia, idCobranca);
    this.mudou();
    return Promise.resolve(this.copiaCobranca(idCobranca));
  }

  consultarCobranca(idCobranca: string): Promise<ResultadoCobranca> {
    const cobranca = this.cobrancas.get(idCobranca);
    if (!cobranca) {
      return Promise.reject(this.naoEncontrado('Cobrança', idCobranca));
    }
    return Promise.resolve(this.copiaCobranca(idCobranca));
  }

  estornar(
    idCobranca: string,
    valor?: number,
    opcoes?: { chaveIdempotencia?: string },
  ): Promise<ResultadoEstorno> {
    const cobranca = this.cobrancas.get(idCobranca);
    if (!cobranca) {
      return Promise.reject(this.naoEncontrado('Cobrança', idCobranca));
    }

    // Boleto: como no Asaas, o provedor não devolve sozinho; gera um link para quem pagou informar a conta.
    if (cobranca.meioPagamento === 'boleto') {
      return Promise.reject(
        new GatewayPagamentoErro(
          'RECUSADO',
          `Boleto: envie a quem apoiou o link para informar a conta da devolução: https://fake.local/devolucao/${idCobranca}`,
          false,
        ),
      );
    }

    // Retry do worker com a mesma chave: devolve o resultado anterior, sem estornar de novo.
    const chave = opcoes?.chaveIdempotencia;
    const anterior = chave ? cobranca.estornosPorChave.get(chave) : undefined;
    if (anterior) return Promise.resolve({ ...anterior });

    if (cobranca.status !== 'confirmada') {
      return Promise.reject(
        new GatewayPagamentoErro(
          'RECUSADO',
          `Só é possível estornar cobrança confirmada (status atual: ${cobranca.status}).`,
          false,
          400,
        ),
      );
    }

    const restante = arredondar2(cobranca.valor - cobranca.valorEstornado);
    // Valor omitido = devolve tudo que ainda resta. Valor informado = EXATAMENTE esse valor, nunca o cheio.
    const aEstornar = valor === undefined ? restante : arredondar2(valor);
    if (!(aEstornar > 0) || aEstornar > restante) {
      return Promise.reject(
        new GatewayPagamentoErro(
          'RECUSADO',
          `Valor de estorno inválido (${aEstornar}); restante estornável: ${restante}.`,
          false,
          400,
        ),
      );
    }

    cobranca.valorEstornado = arredondar2(cobranca.valorEstornado + aEstornar);
    if (cobranca.valorEstornado >= cobranca.valor)
      cobranca.status = 'estornada';

    const resultado: ResultadoEstorno = {
      idCobranca,
      valorEstornado: aEstornar,
      valorTotalEstornado: cobranca.valorEstornado,
      status: cobranca.status,
      concluido: true,
    };
    if (chave) cobranca.estornosPorChave.set(chave, resultado);
    this.emitir('FAKE_PAYMENT_REFUNDED', { payment: { id: idCobranca } });
    return Promise.resolve({ ...resultado });
  }

  // ------------------------------------------------------------------------------------------------------------
  // RepasseGatewayPort
  // ------------------------------------------------------------------------------------------------------------

  transferir(params: TransferirParams): Promise<ResultadoRepasse> {
    const idExistente = this.repassePorChave.get(params.chaveIdempotencia);
    if (idExistente) {
      return Promise.resolve(this.copiaRepasse(idExistente));
    }

    if (!(params.valor > 0)) {
      return Promise.reject(
        new GatewayPagamentoErro(
          'RECUSADO',
          'Valor da transferência precisa ser maior que zero.',
          false,
          400,
        ),
      );
    }

    this.contadorRepasse += 1;
    const idTransferencia = `fake_trf_${this.marca}_${String(this.contadorRepasse).padStart(6, '0')}`;
    this.repasses.set(idTransferencia, {
      idTransferencia,
      status: 'processando',
      valor: arredondar2(params.valor),
      chaveIdempotencia: params.chaveIdempotencia,
    });
    this.repassePorChave.set(params.chaveIdempotencia, idTransferencia);
    this.mudou();
    return Promise.resolve(this.copiaRepasse(idTransferencia));
  }

  // Ajuda de teste/dev: define quem é o titular de uma chave Pix no "diretório" do Fake.
  registrarChavePix(chave: string, documento?: string, nome?: string): void {
    this.chavesPix.set(chave, { documento, nome });
    this.mudou();
  }

  // DICT de mentira. Chave registrada: devolve o titular registrado. Não registrada: uma chave CPF pertence ao próprio
  // CPF (comodidade para desenvolver); qualquer outra "existe" sem titular conhecido (a verificação automática não
  // fecha e a conta fica pendente de confirmação).
  consultarChavePix(destino: {
    tipoChave: string;
    chave: string;
  }): Promise<ResultadoConsultaChavePix> {
    const registrada = this.chavesPix.get(destino.chave);
    if (registrada) {
      return Promise.resolve({
        existe: true,
        documentoTitular: registrada.documento,
        nomeTitular: registrada.nome,
      });
    }
    return Promise.resolve({
      existe: true,
      documentoTitular: destino.tipoChave === 'cpf' ? destino.chave : undefined,
    });
  }

  consultarTransferencia(idTransferencia: string): Promise<ResultadoRepasse> {
    if (!this.repasses.has(idTransferencia)) {
      return Promise.reject(
        this.naoEncontrado('Transferência', idTransferencia),
      );
    }
    return Promise.resolve(this.copiaRepasse(idTransferencia));
  }

  // ------------------------------------------------------------------------------------------------------------
  // WebhookVerifierPort
  // ------------------------------------------------------------------------------------------------------------

  // O Fake aprova qualquer saque que o chamador diga conhecer: serve só para exercitar o endpoint em desenvolvimento.
  verificarAutenticidadeSaque(cabecalhos: CabecalhosHttp): boolean {
    return this.verificarAutenticidade(cabecalhos);
  }

  extrairAutorizacaoSaque(corpo: unknown): AutorizacaoSaqueDto {
    const dados = (corpo ?? {}) as Record<string, unknown>;
    const dadosTransferencia = (dados['transfer'] ?? {}) as Record<
      string,
      unknown
    >;
    return {
      tipo: dados['type'] === 'TRANSFER' ? 'transferencia' : 'outro',
      idTransferencia:
        typeof dadosTransferencia['id'] === 'string'
          ? dadosTransferencia['id']
          : undefined,
      referenciaExterna:
        typeof dadosTransferencia['externalReference'] === 'string'
          ? dadosTransferencia['externalReference']
          : undefined,
      valor:
        typeof dadosTransferencia['value'] === 'number'
          ? dadosTransferencia['value']
          : undefined,
      chavePixDestino:
        typeof dadosTransferencia['pixAddressKey'] === 'string'
          ? dadosTransferencia['pixAddressKey']
          : undefined,
    };
  }

  montarRespostaAutorizacaoSaque(aprovado: boolean, motivo?: string): unknown {
    return aprovado
      ? { status: 'APPROVED' }
      : { status: 'REFUSED', refuseReason: motivo };
  }

  verificarAutenticidade(cabecalhos: CabecalhosHttp): boolean {
    return tokensIguais(
      cabecalhos[CABECALHO_TOKEN_FAKE],
      TOKEN_WEBHOOK_FAKE_PADRAO,
    );
  }

  extrairEvento(corpo: unknown): EventoPagamentoDto {
    const aviso = corpo as Partial<PayloadWebhookFake> | null;
    if (
      typeof aviso !== 'object' ||
      aviso === null ||
      typeof aviso.id !== 'string' ||
      typeof aviso.event !== 'string'
    ) {
      throw new GatewayPagamentoErro(
        'RECUSADO',
        'Corpo de webhook do Fake em formato inválido.',
        false,
        400,
      );
    }
    return {
      provedor: this.provedor,
      idEventoExterno: aviso.id,
      tipoEvento: TIPOS_EVENTO[aviso.event] ?? 'desconhecido',
      tipoEventoOriginal: aviso.event,
      idCobranca: aviso.payment?.id,
      idTransferencia: aviso.transfer?.id,
      payload: corpo,
    };
  }

  // ------------------------------------------------------------------------------------------------------------
  // Internos
  // ------------------------------------------------------------------------------------------------------------

  private proximoIdCobranca(): string {
    this.contadorCobranca += 1;
    return `fake_pay_${this.marca}_${String(this.contadorCobranca).padStart(6, '0')}`;
  }

  private emitir(
    event: string,
    corpo: Pick<PayloadWebhookFake, 'payment' | 'transfer'>,
  ): void {
    this.contadorEvento += 1;
    const payload: PayloadWebhookFake = {
      id: `fake_evt_${this.marca}_${String(this.contadorEvento).padStart(6, '0')}`,
      event,
      ...corpo,
    };
    this.eventos.push(payload);
    // O estado já mudou antes de todo emitir() (confirmar, liberar, expirar, estornar, concluir): salva antes de avisar.
    this.mudou();
    this.notificar(payload);
  }

  private mudou(): void {
    for (const ouvinte of this.ouvintesMudanca) ouvinte();
  }

  private trocarMapa<V>(mapa: Map<string, V>, pares: [string, V][]): void {
    mapa.clear();
    for (const [chave, valor] of pares) mapa.set(chave, valor);
  }

  private notificar(payload: PayloadWebhookFake): void {
    for (const ouvinte of this.ouvintes) ouvinte(payload);
  }

  private obterCobranca(id: string): CobrancaFake {
    const cobranca = this.cobrancas.get(id);
    if (!cobranca) throw this.naoEncontrado('Cobrança', id);
    return cobranca;
  }

  private obterRepasse(id: string): RepasseFake {
    const repasse = this.repasses.get(id);
    if (!repasse) throw this.naoEncontrado('Transferência', id);
    return repasse;
  }

  // Cópia sem os campos internos do Fake: quem chama só enxerga o ResultadoCobranca da porta, e mutar o resultado
  // devolvido nunca altera o estado do "provedor".
  private copiaCobranca(id: string): ResultadoCobranca {
    const cobranca = this.obterCobranca(id);
    const resultado: ResultadoCobranca = {
      idCobranca: cobranca.idCobranca,
      status: cobranca.status,
      meioPagamento: cobranca.meioPagamento,
      valor: cobranca.valor,
      valorEstornado: cobranca.valorEstornado,
      dinheiroLiberado: cobranca.dinheiroLiberado === true,
    };
    if (cobranca.pix) resultado.pix = { ...cobranca.pix };
    if (cobranca.linkPagamento)
      resultado.linkPagamento = cobranca.linkPagamento;
    if (cobranca.boleto) resultado.boleto = { ...cobranca.boleto };
    if (cobranca.idSplit) resultado.idSplit = cobranca.idSplit;
    return resultado;
  }

  private copiaRepasse(id: string): ResultadoRepasse {
    const repasse = this.obterRepasse(id);
    const resultado: ResultadoRepasse = {
      idTransferencia: repasse.idTransferencia,
      status: repasse.status,
      valor: repasse.valor,
    };
    if (repasse.motivoFalha) resultado.motivoFalha = repasse.motivoFalha;
    return resultado;
  }

  private naoEncontrado(item: string, id: string): GatewayPagamentoErro {
    return new GatewayPagamentoErro(
      'NAO_ENCONTRADO',
      `${item} não encontrada no Fake: ${id}`,
      false,
      404,
    );
  }
}
