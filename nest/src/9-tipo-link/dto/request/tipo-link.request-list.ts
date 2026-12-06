import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PaginacaoQueryDto } from '../../../commons/database/dto/paginacao.query.dto';
import { BooleanoDaQuery } from '../../../commons/validacao/transformacoes.decorator';

const ESCOPOS_VALIDOS = ['perfil', 'atualizacao'] as const;
export type EscopoTipoLink = (typeof ESCOPOS_VALIDOS)[number];

export class TipoLinkRequestList extends PaginacaoQueryDto {
  @IsOptional()
  @BooleanoDaQuery()
  @IsBoolean()
  ativo?: boolean;

  // Filtra pelo permite_* do contexto, para o combo mostrar só os tipos que trg_valida_escopo_tipolink aceita.
  @IsOptional()
  @IsIn(ESCOPOS_VALIDOS)
  escopo?: EscopoTipoLink;
}
