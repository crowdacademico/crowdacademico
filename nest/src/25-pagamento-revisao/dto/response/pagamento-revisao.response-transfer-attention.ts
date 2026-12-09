// Um repasse que pede olhar humano (tela Repasses com Atenção).
export class PagamentoRevisaoResponseTransferAttention {
  idRepasse: number;
  idCampanha: number;
  titulo: string;
  status: string;
  valorLiquido: number;
  tentativas: number;
  idTransferenciaApi: string | null;
  ultimoMotivo: string | null;
  // true = o dono da campanha ainda não cadastrou/verificou a chave Pix: o repasse espera na fila, sem erro.
  aguardandoConta: boolean;
}
