import { createHash, randomBytes } from 'crypto';

// SHA-256, não bcrypt: confirmar_email_por_token() busca por igualdade, e o bcrypt tem salt aleatório.
export function gerarTokenVerificacaoEmail(): { token: string; hash: string } {
  const token = randomBytes(32).toString('hex');
  return { token, hash: hashTokenVerificacaoEmail(token) };
}

export function hashTokenVerificacaoEmail(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
