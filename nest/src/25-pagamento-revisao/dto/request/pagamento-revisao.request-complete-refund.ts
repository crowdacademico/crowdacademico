import { IsNumber, IsPositive, Max } from 'class-validator';
import { PagamentoRevisaoRequestNote } from './pagamento-revisao.request-note';

export class PagamentoRevisaoRequestCompleteRefund extends PagamentoRevisaoRequestNote {
  // Valor devolvido (em reais): sempre o valor inteiro da contribuição, o banco recusa outro (90035).
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'valor deve ter no máximo 2 casas decimais.' },
  )
  @IsPositive({ message: 'valor deve ser maior que zero.' })
  @Max(99999999.99)
  valor: number;
}
