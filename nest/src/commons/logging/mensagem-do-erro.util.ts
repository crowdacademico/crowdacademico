// O texto de um erro qualquer, para log e para mensagem: `catch` recebe `unknown`, que pode não ser um Error.
export function mensagemDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

// A pilha do erro para o log (segundo argumento do logger.error); sem pilha, o texto dele.
export function pilhaDoErro(erro: unknown): string | undefined {
  return erro instanceof Error ? erro.stack : String(erro);
}
