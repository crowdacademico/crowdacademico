import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

// Query string chega como texto: @Type(() => Number) converte (transform: true no ValidationPipe). Ausentes,
// paginar() aplica os padrões.
export class PaginacaoQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tamanho?: number;
}
