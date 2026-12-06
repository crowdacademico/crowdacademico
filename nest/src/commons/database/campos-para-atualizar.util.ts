import { BadRequestException } from '@nestjs/common';

// Os campos de um UPDATE parcial (PATCH): só os que vieram no corpo. `undefined` = "não muda"; `null` continua
// valendo (limpa a coluna). Sem nenhum, 400 claro em vez do erro de sintaxe do Postgres (`UPDATE ... SET` sem
// coluna é SQL inválido).
export function camposParaAtualizar<T extends Record<string, unknown>>(
  campos: T,
): Partial<T> {
  const definidos = Object.fromEntries(
    Object.entries(campos).filter(([, valor]) => valor !== undefined),
  ) as Partial<T>;
  if (Object.keys(definidos).length === 0) {
    throw new BadRequestException('Nenhum campo para atualizar.');
  }
  return definidos;
}
