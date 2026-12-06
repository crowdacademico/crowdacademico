import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

// Congelamento depois do início, data >= data_inicio e limite de marcos são do banco (fn_congela_marco_cronograma,
// fn_valida_data_marco_cronograma, fn_valida_limite_max_marco_cronograma).
export class MarcoCronogramaRequestCreate {
  @IsInt()
  idCampanha: number;

  @IsString()
  @MaxLength(150)
  titulo: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  descricao?: string;

  @IsDateString()
  dataPrevista: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordem?: number;
}
