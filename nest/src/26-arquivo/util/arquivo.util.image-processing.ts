import sharp from 'sharp';
import {
  ContextoArquivo,
  PERFIL_PROCESSAMENTO_POR_CONTEXTO,
} from '../constants/arquivo.constants';

// Só depois de conferida a assinatura. Na ordem: rotate() grava nos pixels a orientação da EXIF (senão a foto de
// celular sai de lado); resize() até o teto do contexto, sem esticar imagem menor; webp() reduz o tamanho, e o
// sharp não copia metadado sem withMetadata(), então a EXIF (localização, aparelho) sai junto.
export async function processarImagem(
  bytesOriginais: Buffer,
  contexto: ContextoArquivo,
): Promise<Buffer> {
  const perfil = PERFIL_PROCESSAMENTO_POR_CONTEXTO[contexto];

  return sharp(bytesOriginais)
    .rotate()
    .resize({
      width: perfil.larguraMaxima,
      withoutEnlargement: true,
    })
    .webp({ quality: perfil.qualidadeWebp })
    .toBuffer();
}
