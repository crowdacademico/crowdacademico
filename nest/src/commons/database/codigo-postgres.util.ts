import { ForbiddenException } from '@nestjs/common';
import { CODIGO_PG_RLS_VIOLATION } from './postgres-exception.filter';

// O erro veio do Postgres com este SQLSTATE? Confere de verdade (objeto com `code`) em vez de afirmar o tipo com
// `as`: um erro que não é do banco (ex.: uma exceção HTTP) simplesmente não bate.
export function temCodigoPostgres(erro: unknown, codigo: string): boolean {
  return (
    typeof erro === 'object' &&
    erro !== null &&
    'code' in erro &&
    erro.code === codigo
  );
}

// Para o .catch() de uma escrita: a RLS barrou a linha (42501) vira 403 com a mensagem da tela; qualquer outro
// erro (ex.: duplicidade) segue para o filtro global.
export function recusaDaRlsVira403(mensagem: string) {
  return (erro: unknown): never => {
    if (temCodigoPostgres(erro, CODIGO_PG_RLS_VIOLATION)) {
      throw new ForbiddenException(mensagem);
    }
    throw erro;
  };
}
