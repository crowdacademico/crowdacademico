import { SetMetadata } from '@nestjs/common';

export const CHAVE_SEM_TRANSACAO_GLOBAL = 'semTransacaoGlobal';

// Para rota que espera alguém de fora (o gateway): o interceptor não abre transação nem prende client
// (DOCUMENTACAO_BACKEND.md §2.2-B). Nela, obterBanco() lança, a sessão não é montada (use executarTransacaoCurta ou
// função SECURITY DEFINER) e nada é desfeito sozinho entre os passos.
export const SemTransacaoGlobal = () =>
  SetMetadata(CHAVE_SEM_TRANSACAO_GLOBAL, true);
