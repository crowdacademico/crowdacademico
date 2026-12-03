import { IsNotEmpty, IsString } from 'class-validator';
import { PaginacaoQueryDto } from '../../../commons/database/dto/paginacao.query.dto';

// Nome físico da tabela, como fn_log_auditoria() grava (DOCUMENTACAO_BD.md [05-L]); várias vêm separadas por
// vírgula. Sem @IsIn: nome que não existe só devolve lista vazia, e a consulta é parametrizada.
export class LogAuditoriaRequestList extends PaginacaoQueryDto {
  @IsString()
  @IsNotEmpty()
  tabela: string;
}
