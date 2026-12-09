import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

// Com alguém no mural, o valor mínimo não muda e a recompensa não é desativada (fn_recompensa_trava, 05, 91067); a
// mensagem continua editável.
export class RecompensaRequestUpdate {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'O valor mínimo precisa ser maior que zero.' })
  valorMinimo?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  descricao?: string | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
