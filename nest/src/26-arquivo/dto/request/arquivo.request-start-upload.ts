import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  TAMANHO_MAXIMO_BYTES_ABSOLUTO,
  TIPOS_MIME_PERMITIDOS,
} from '../../constants/arquivo.constants';

export class ArquivoRequestStartUpload {
  // Só para arquivo.nome_original e o Content-Disposition do PDF; a chave no bucket é sempre um randomUUID.
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nomeOriginal: string;

  @IsString()
  @IsIn(TIPOS_MIME_PERMITIDOS, {
    message: `tipoMime precisa ser um dos formatos aceitos: ${TIPOS_MIME_PERMITIDOS.join(
      ', ',
    )}. SVG nunca é aceito (pode conter script embutido - ver arquivo.constants.ts).`,
  })
  tipoMime: (typeof TIPOS_MIME_PERMITIDOS)[number];

  // Teto de FORMA aqui (o maior entre os 4 tipos) - o teto de negócio de
  // verdade, por tipo, é conferido em
  // arquivo.service.start-upload.ts.executar().
  @IsInt()
  @Min(1)
  @Max(TAMANHO_MAXIMO_BYTES_ABSOLUTO)
  tamanhoBytes: number;
}
