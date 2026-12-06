import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TextoLimpo } from '../../../commons/validacao/transformacoes.decorator';

// Só nome e ativo. codigoCnpq é a chave estável do catálogo, e mudar o pai é reorganização que o banco não
// valida (sem checagem de hierarquia).
export class AreaConhecimentoRequestUpdate {
  @TextoLimpo()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nome?: string;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
