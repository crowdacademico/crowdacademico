import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { TextoLimpo } from '../../../commons/validacao/transformacoes.decorator';

export class AreaConhecimentoRequestCreate {
  // Formato da tabela do CNPq sem o dígito verificador (RF-050, "X.YY.00.00"; ex.: 1.03.00.00): a grande área com
  // 1 dígito. A unicidade é UK_AREA_CONHECIMENTO_CODIGO_CNPQ, no banco.
  @IsString()
  @Matches(/^\d\.\d{2}\.\d{2}\.\d{2}$/, {
    message: 'codigoCnpq precisa seguir o formato do CNPq, ex.: "1.03.00.00".',
  })
  codigoCnpq: string;

  @TextoLimpo()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100) // bate com area_conhecimento.nome VARCHAR(100), 01_extensoes_enums_tabelas.sql
  nome: string;

  // Ausente = grande área; informado = área filha. O service confere que o pai é grande área, porque o banco
  // não impede um terceiro nível.
  @IsOptional()
  @IsInt()
  @Min(1)
  idPai?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
