import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TIPOS_MOTIVO_DENUNCIA } from '../../../commons/database/db.types';
import type { TipoMotivoDenuncia } from '../../../commons/database/db.types';
import { TextoLimpo } from '../../../commons/validacao/transformacoes.decorator';

export class MotivoDenunciaRequestUpdate {
  // NOT NULL no banco (`descricao` é o único identificador legível do motivo). Omitido = não muda; presente =
  // precisa ser uma string não vazia, `null` não é aceito aqui (diferente do padrão de `regex` em
  // TipoLinkRequestUpdate).
  @TextoLimpo()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  descricao?: string;

  // Trocar o tipo de um motivo já usado não invalida denúncias antigas: só vale para as novas.
  @IsOptional()
  @IsIn(TIPOS_MOTIVO_DENUNCIA)
  tipo?: TipoMotivoDenuncia;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
