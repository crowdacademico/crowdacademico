export class AreaConhecimentoResponse {
  idAreaConhecimento: number;
  codigoCnpq: string;
  nome: string;
  // null = grande área; preenchido = área filha (DOCUMENTACAO_BD.md [01-C]).
  idPai: number | null;
  // Nome da grande área raiz, quando `idPai` está preenchido - poupa o
  // front de um segundo GET só pra montar o breadcrumb "Grande Área >
  // Área" no formulário de campanha. NULL pra grande área raiz (não tem
  // pai) ou quando o pai não foi carregado.
  nomePai: string | null;
  ativo: boolean;
}
