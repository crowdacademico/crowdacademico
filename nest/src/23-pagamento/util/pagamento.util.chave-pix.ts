// Telefone de chave Pix só com DDD + número: tira o 55 do país quando ele vem na frente (o sistema guarda "+55DDDNUMERO";
// o Asaas espera e devolve sem ele).
export function telefoneSemCodigoDoPais(chave: string): string {
  const digitos = chave.replace(/\D/g, '');
  return digitos.length > 11 && digitos.startsWith('55')
    ? digitos.slice(2)
    : digitos;
}
