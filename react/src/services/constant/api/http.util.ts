// Compartilhado por todo services/*/api: mesma lógica de tratar resposta (erro HTTP -> Error com a mensagem do
// backend; corpo vazio -> undefined) em todo lugar que chama a API.
//
// Corpo vazio: checar só `status === 204` não basta. Endpoint que só cria um vínculo (sem nada útil para
// devolver, ex.: POST /papel-permissao, POST /usuario-papel) volta com corpo vazio, mas o Nest manda 201
// (padrão de POST), não 204, e `.json()` num corpo vazio quebra com "Unexpected end of JSON input". Ler como
// texto primeiro e só fazer JSON.parse se tiver algo cobre QUALQUER status com corpo vazio, sem precisar
// lembrar de decorar cada endpoint futuro com @HttpCode(204).

// ErroHttp carrega o `status` HTTP junto da mensagem: o backend categoriza erro em 4 faixas de HTTP pelo
// ERRCODE (postgres-exception.filter.ts), e sem o status `traduzir-erro.util.ts` não teria como tratar
// 429/5xx/etc de forma diferente do resto. `instanceof Error` continua funcionando normalmente em todo `catch`.
//
// `campos`: erros por campo do formulário, quando o backend manda ({ <campo>: [mensagens] }; validação do DTO
// e duplicidade, ver nest/src/commons/validacao e mensagens-duplicidade.constants.ts). useErroToast os guarda
// para o componente `Campo` mostrar embaixo do campo certo.
//
// `aguardarSegundos`: no 429 de ritmo (ex.: o intervalo mínimo entre envios de arquivo, RF-094), quantos segundos
// faltam; quem envia em sequência espera e continua (enviar-arquivo.util.ts).
export class ErroHttp extends Error {
  status: number;
  campos?: Record<string, string[]>;
  aguardarSegundos?: number;

  constructor(mensagem: string, status: number, campos?: Record<string, string[]>, aguardarSegundos?: number) {
    super(mensagem);
    this.name = 'ErroHttp';
    this.status = status;
    this.campos = campos;
    this.aguardarSegundos = aguardarSegundos;
  }
}

// Fronteira de rede, uma das poucas do projeto onde `as` é permitido: `as` é proibido para converter um valor
// cujo tipo o compilador já saberia deduzir, mas aqui o tipo é estruturalmente desconhecido (bytes crus da rede
// virando dado tipado, sem validação em runtime nenhuma no projeto). A garantia é a confiança de que o backend
// manda o formato que promete: o compilador passa a confiar no que é afirmado nestas duas linhas, e se o Nest
// mudar um DTO e `type/` não acompanhar, nada aqui avisa (fraqueza conhecida, ver DOCUMENTACAO_FRONTEND.md).
//
// `T` sem valor padrão de propósito: esquecer de informar (ex.: `tratarResposta(resposta)` sem `<...>`) vira
// erro de compilação, não `any` silencioso. Endpoint que não devolve nada de útil (POST /papel-permissao, POST
// /usuario-papel) declara `tratarResposta<void>(...)` no ponto de uso: autodocumenta o corpo vazio, sem custo
// em nenhum outro lugar.
export async function tratarResposta<T>(resposta: Response): Promise<T> {
  if (!resposta.ok) {
    // `message` pode ser texto ou lista de textos (validação por DTO no Nest devolve lista); a lista vira um
    // texto só. Cada mensagem já termina em ponto, então o separador é um espaço ("CPF inválido. Nome...").
    const corpo = (await resposta.json().catch(() => null)) as
      | { message?: string | string[]; campos?: Record<string, string[]>; aguardarSegundos?: number }
      | null;
    const mensagem = Array.isArray(corpo?.message) ? corpo.message.join(' ') : corpo?.message;
    throw new ErroHttp(mensagem || `Erro HTTP ${resposta.status}`, resposta.status, corpo?.campos, corpo?.aguardarSegundos);
  }
  const texto = await resposta.text();
  return texto ? (JSON.parse(texto) as T) : (undefined as T);
}
