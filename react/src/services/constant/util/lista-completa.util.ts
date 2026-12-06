// Confere na compilação que uma lista de ordem tem todos os valores do tipo; o que falta aparece em faltando.
// Uso: export const ORDEM = listaCompleta<StatusCampanha>()(['rascunho', 'ativo', ...] as const);
export function listaCompleta<Todos extends string>() {
  return <Lista extends readonly Todos[]>(
    lista: Lista & ([Exclude<Todos, Lista[number]>] extends [never] ? unknown : { faltando: Exclude<Todos, Lista[number]> }),
  ): Lista => lista;
}
