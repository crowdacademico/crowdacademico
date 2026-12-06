import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

// Congelamento depois da aprovação e limite de itens são do banco (fn_congela_orcamento_campanha,
// fn_valida_limite_max_orcamento_campanha).
export class OrcamentoCampanhaRequestCreate {
  @IsInt()
  idCampanha: number;

  @IsString()
  @MaxLength(150)
  categoria: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  descricao?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  valor: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordem?: number;
}
