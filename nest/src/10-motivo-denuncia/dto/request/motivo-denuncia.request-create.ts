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

export class MotivoDenunciaRequestCreate {
  // VARCHAR(255) no banco. Obrigatório: sem `codigo` (a chave estável tipo CAMP-001 não existe no catálogo,
  // porque nenhuma trigger/função de 05_regras_negocio.sql a lia), `descricao` é o ÚNICO identificador legível
  // do motivo.
  @TextoLimpo()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  descricao: string;

  // Decide se o motivo aparece na denúncia de campanha ou de perfil; trg_valida_tipo_motivo_denuncia
  // (05_regras_negocio.sql [05-K-1]) barra o motivo do tipo errado.
  @IsIn(TIPOS_MOTIVO_DENUNCIA)
  tipo: TipoMotivoDenuncia;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
