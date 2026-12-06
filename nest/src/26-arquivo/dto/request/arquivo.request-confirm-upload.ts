import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PASTA_PENDENTE } from '../../../commons/storage/storage.constants';
import {
  CONTEXTOS_ARQUIVO,
  TAMANHO_MAXIMO_BYTES_ABSOLUTO,
  TIPOS_MIME_PERMITIDOS,
} from '../../constants/arquivo.constants';

// Repete nomeOriginal/tipoMime/tamanhoBytes de ArquivoRequestStartUpload
// de propósito: o service confere os três contra o que está de verdade no
// bucket (obterInfoObjeto + lerPrimeirosBytes) antes de gravar qualquer
// linha em `arquivo` - nunca confia só no que o corpo desta requisição diz.
export class ArquivoRequestConfirmUpload {
  @IsString()
  @IsNotEmpty()
  @Matches(new RegExp(`^${PASTA_PENDENTE}`), {
    message:
      'chave precisa ser a de um upload pendente, gerada por ' +
      'POST /arquivo/upload/iniciar - nunca um caminho arbitrário.',
  })
  chave: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nomeOriginal: string;

  @IsString()
  @IsIn(TIPOS_MIME_PERMITIDOS)
  tipoMime: (typeof TIPOS_MIME_PERMITIDOS)[number];

  @IsInt()
  @Min(1)
  @Max(TAMANHO_MAXIMO_BYTES_ABSOLUTO)
  tamanhoBytes: number;

  // Só escolhe o teto de redimensionamento; não protege nada, então mentir aqui só piora a própria imagem.
  @IsString()
  @IsIn(CONTEXTOS_ARQUIVO)
  contexto: (typeof CONTEXTOS_ARQUIVO)[number];
}
