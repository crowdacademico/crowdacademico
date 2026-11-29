import { createHash, timingSafeEqual } from 'crypto';

// Confere o token de um webhook em tempo constante (não vaza, pelo tempo de resposta, quantos caracteres estavam certos).
// O hash iguala o tamanho dos dois lados, que timingSafeEqual exige; assim o tamanho do token real também não vaza.
// Cabeçalho repetido chega como lista: vale o primeiro.
export function tokensIguais(
  recebido: string | string[] | undefined,
  esperado: string,
): boolean {
  const valor = Array.isArray(recebido) ? recebido[0] : recebido;
  if (!valor) return false;
  const hash = (texto: string) => createHash('sha256').update(texto).digest();
  return timingSafeEqual(hash(valor), hash(esperado));
}
