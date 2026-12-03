// Formato mínimo de e-mail no formulário (algo@algo.algo, sem espaço), para avisar antes de enviar. A validação de
// verdade é a do Nest (`@IsEmail`); esta só evita uma ida ao servidor por erro de digitação. Usada no Cadastro e no
// Esqueci a senha.
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailValido(email: string): boolean {
  return REGEX_EMAIL.test(email.trim());
}

// Caracteres de verdade, como o `char_length` do banco: um emoji vale 1 (o `.length` do JavaScript conta 2).
// Usada no contador e na validação dos campos de texto livre com limite (RF-076).
export function contarCaracteres(texto: string): number {
  return [...texto].length;
}

// A mensagem de erro do campo de texto livre que passou do limite, ou false se coube.
export function erroLimiteCaracteres(texto: string, limite: number, campo: string): string | false {
  return contarCaracteres(texto) > limite && `${campo} passou do limite de ${limite.toLocaleString('pt-BR')} caracteres.`;
}

// Dígito verificador do CPF e do CNPJ (módulo 11): soma dos dígitos vezes os pesos; resto 0 ou 1 vira 0.
function digitoVerificador(base: string, pesos: number[]): number {
  const soma = base.split('').reduce((total, d, i) => total + Number(d) * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

// CPF com os dois dígitos verificadores certos (aceita com ou sem pontuação). Os 11 iguais (111.111.111-11) passam
// na conta, mas não existem: recusados.
export function cpfValido(cpf: string): boolean {
  const digitos = cpf.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digitos) || /^(\d)\1+$/.test(digitos)) return false;
  const d1 = digitoVerificador(digitos.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digitoVerificador(digitos.slice(0, 9) + d1, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return digitos.endsWith(`${d1}${d2}`);
}

export function cnpjValido(cnpj: string): boolean {
  const digitos = cnpj.replace(/\D/g, '');
  if (!/^\d{14}$/.test(digitos) || /^(\d)\1+$/.test(digitos)) return false;
  const d1 = digitoVerificador(digitos.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digitoVerificador(digitos.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return digitos.endsWith(`${d1}${d2}`);
}
