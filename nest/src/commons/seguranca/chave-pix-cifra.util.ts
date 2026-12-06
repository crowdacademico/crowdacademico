// A chave Pix pode ser o CPF, então usa a mesma cifra do CPF (cpf-cifra.util.ts). Só decifrada no repasse, e
// nunca vai para log.
import { cifrarCpf, decifrarCpf } from './cpf-cifra.util';

export function cifrarChavePix(chavePix: string): string {
  return cifrarCpf(chavePix);
}

export function decifrarChavePix(valorSalvo: string): string {
  return decifrarCpf(valorSalvo);
}
