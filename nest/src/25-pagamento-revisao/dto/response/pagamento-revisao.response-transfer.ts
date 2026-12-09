// Um repasse na lista do painel (todos, não só os que pedem atenção).
export class PagamentoRevisaoResponseTransfer {
  idRepasse: number;
  idCampanha: number;
  tituloCampanha: string;
  valorBruto: number;
  valorLiquido: number;
  metaAtingida: boolean;
  status: string;
  // Mesmo sentido de PagamentoRevisaoResponseTransferAttention.aguardandoConta (só muda o rótulo de um repasse pendente).
  aguardandoConta: boolean;
  criadoEm: Date;
  repassadoEm: Date | null;
}
