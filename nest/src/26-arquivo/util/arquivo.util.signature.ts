import { TipoMimePermitido } from '../constants/arquivo.constants';

// O tipo declarado pelo navegador é só uma afirmação; o que vale são os primeiros bytes (DOCUMENTACAO_BACKEND.md
// §8.4). Usado em confirmar-upload, quando o objeto já está em pendente/.
function comecaCom(bytes: Buffer, assinatura: number[]): boolean {
  return (
    bytes.length >= assinatura.length &&
    assinatura.every((byte, i) => bytes[i] === byte)
  );
}

export function assinaturaCorrespondeAoTipo(
  bytes: Buffer,
  tipoMime: TipoMimePermitido,
): boolean {
  switch (tipoMime) {
    case 'image/jpeg':
      // FF D8 FF - todo JPEG começa assim (marcador SOI seguido do
      // primeiro marcador de segmento).
      return comecaCom(bytes, [0xff, 0xd8, 0xff]);

    case 'image/png':
      // 89 50 4E 47 0D 0A 1A 0A - assinatura fixa de 8 bytes do formato PNG.
      return comecaCom(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    case 'image/webp':
      // Contêiner RIFF: 4 bytes "RIFF", 4 bytes de tamanho (variam,
      // ignorados), 4 bytes "WEBP".
      return (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytes.subarray(8, 12).toString('ascii') === 'WEBP'
      );

    case 'application/pdf':
      // "%PDF-" - todo PDF começa com isso (a versão vem logo depois,
      // ex. "%PDF-1.7").
      return (
        bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-'
      );

    default:
      return false;
  }
}
