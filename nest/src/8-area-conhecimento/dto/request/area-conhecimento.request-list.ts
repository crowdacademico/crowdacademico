import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { PaginacaoQueryDto } from '../../../commons/database/dto/paginacao.query.dto';
import { BooleanoDaQuery } from '../../../commons/validacao/transformacoes.decorator';

// Para o combo em cascata: raiz=true lista as grandes áreas; idPai, as filhas. raiz=true prevalece.
export class AreaConhecimentoRequestList extends PaginacaoQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idPai?: number;

  @IsOptional()
  @BooleanoDaQuery()
  @IsBoolean()
  raiz?: boolean;

  @IsOptional()
  @BooleanoDaQuery()
  @IsBoolean()
  ativo?: boolean;
}
