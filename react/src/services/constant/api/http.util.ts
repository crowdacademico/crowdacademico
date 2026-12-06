// Corpo vazio: lê como texto e só faz JSON.parse se houver algo, porque POST de vínculo volta 201 sem corpo.

// ErroHttp leva o status (para traduzirErro), campos (erro por campo, para o Campo) e aguardarSegundos (o
// tempo do 429 de ritmo, RF-094).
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

// Fronteira de rede: o as aqui é confiança no formato do backend, sem validação em runtime. T sem padrão, para
// esquecer o tipo ser erro de compilação; corpo vazio declara tratarResposta<void>.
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
