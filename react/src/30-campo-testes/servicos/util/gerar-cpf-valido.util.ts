// Mesmo cálculo de nest/src/commons/seguranca/cpf-validador.util.ts, só para gerar CPF de teste válido.
function calcularDigitoVerificador(digitos: number[], pesoInicial: number): number {
  const soma = digitos.reduce((acumulado, digito, indice) => acumulado + digito * (pesoInicial - indice), 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function gerarCpfValido(): string {
  // 9 dígitos aleatórios, redesenhados se saírem todos iguais (CPF de
  // dígito repetido, tipo 111.111.111-XX, é barrado à parte no validador
  // real, mais simples nunca gerar um assim do que gerar e descartar).
  let base: number[];
  do {
    base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  } while (base.every((digito) => digito === base[0]));

  const digitoVerificador1 = calcularDigitoVerificador(base, 10);
  const digitoVerificador2 = calcularDigitoVerificador([...base, digitoVerificador1], 11);
  return [...base, digitoVerificador1, digitoVerificador2].join('');
}
