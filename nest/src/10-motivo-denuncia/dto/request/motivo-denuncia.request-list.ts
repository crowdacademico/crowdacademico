import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PaginacaoQueryDto } from '../../../commons/database/dto/paginacao.query.dto';
import { TIPOS_MOTIVO_DENUNCIA } from '../../../commons/database/db.types';
import { BooleanoDaQuery } from '../../../commons/validacao/transformacoes.decorator';
import type { TipoMotivoDenuncia } from '../../../commons/database/db.types';

export class MotivoDenunciaRequestList extends PaginacaoQueryDto {
  @IsOptional()
  @BooleanoDaQuery()
  @IsBoolean()
  ativo?: boolean;

  // Filtra pelo tipo do alvo, para o combo da denúncia mostrar só os motivos que valem.
  @IsOptional()
  @IsIn(TIPOS_MOTIVO_DENUNCIA)
  tipo?: TipoMotivoDenuncia;
}
