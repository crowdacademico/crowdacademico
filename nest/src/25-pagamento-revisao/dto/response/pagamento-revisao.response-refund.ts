// Uma contribuição em reembolso manual (tela Reembolsos Manuais): o estorno automático desistiu.
export class PagamentoRevisaoResponseRefund {
  idContribuicao: number;
  idCampanha: number;
  // null = contribuição feita sem conta.
  idUsuario: number | null;
  valorBruto: number;
  // O valor da contribuição: a tarifa do provedor, paga por cima, não volta (mesma conta da devolução automática).
  valorADevolver: number;
  meioPagamento: string;
  tentativas: number;
  ultimoMotivo: string | null;
  // Quem contribuiu tem chave Pix de recebimento verificada para onde devolver (a chave em si não sai daqui).
  contribuinteTemContaVerificada: boolean;
}
