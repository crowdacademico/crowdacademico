// O único contrato de armazenamento que o resto do app conhece (DOCUMENTACAO_BACKEND.md §8.2): nada fora de
// commons/storage importa @aws-sdk nem sabe o nome do bucket.
export interface ParametrosUploadPreAssinado {
  // Caminho completo do objeto dentro do bucket (ex.: "pendente/<uuid>.jpg")
  // - decidido pelo service de 26-arquivo, nunca pelo cliente. Ver
  // arquivo.service.start-upload.ts.
  chave: string;
  tipoMime: string;
  // Assinado junto com a URL (vira Content-Length exigido no PUT) - o
  // navegador não consegue enviar um arquivo maior que o declarado, isso é
  // uma camada de proteção ANTES mesmo do arquivo chegar no bucket.
  tamanhoMaximoBytes: number;
  // Só usado hoje pra PDF ("attachment; filename=...") - força o
  // navegador a baixar em vez de tentar renderizar o PDF na própria
  // aba/domínio do bucket (§8.4).
  contentDisposition?: string;
}

export interface UploadPreAssinado {
  urlUpload: string;
  metodo: 'PUT';
  // Cabeçalhos que o cliente PRECISA mandar, com este valor EXATO, no PUT
  // - fazem parte da assinatura da URL; qualquer divergência (tipo,
  // disposition) faz o provedor rejeitar o upload antes de gravar 1 byte.
  cabecalhosObrigatorios: Record<string, string>;
  expiraEm: Date;
}

export interface InfoObjeto {
  existe: boolean;
  tamanhoBytes?: number;
}

export interface ArmazenamentoService {
  /** Gera a URL temporária (PUT) que o navegador usa pra subir o arquivo
   * DIRETO no bucket, sem passar pelo Nest. */
  gerarUploadPreAssinado(
    parametros: ParametrosUploadPreAssinado,
  ): Promise<UploadPreAssinado>;

  /** Confere se o objeto existe de fato no bucket e qual o tamanho real -
   * nunca confiar só no que o cliente diz que enviou. */
  obterInfoObjeto(chave: string): Promise<InfoObjeto>;

  /** Lê só os primeiros N bytes do objeto (Range GET) - o bastante pra
   * conferir a assinatura mágica do formato (JPEG/PNG/WebP/PDF) sem
   * baixar o arquivo inteiro de volta pro servidor. */
  lerPrimeirosBytes(chave: string, quantidadeBytes: number): Promise<Buffer>;

  /** Lê o objeto INTEIRO de volta pro servidor - usado só quando o
   * conteúdo precisa ser processado antes de publicar (hoje: redimensionar
   * e converter imagem pra WebP em confirmar-upload.ts). Não usar pra
   * arquivo grande sem necessidade - ao contrário de lerPrimeirosBytes,
   * isso carrega tudo em memória. */
  lerObjetoCompleto(chave: string): Promise<Buffer>;

  /** Grava um Buffer DIRETO no bucket, sem URL pré-assinada - usado só
   * pelo próprio servidor, depois de já ter processado o conteúdo (ex.:
   * gravar a versão redimensionada/WebP em publico/, no lugar do
   * moverObjeto que só copiava o original sem tocar nos bytes). */
  enviarObjeto(chave: string, bytes: Buffer, tipoMime: string): Promise<void>;

  /** "Move" o objeto de uma chave pra outra (copy + delete - S3 não tem
   * rename/move nativo). Usado pra tirar o arquivo de pendente/ e
   * publicá-lo em publico/ só depois de validado. */
  moverObjeto(chaveOrigem: string, chaveDestino: string): Promise<void>;

  /** Apaga o objeto do bucket. Usado quando a validação de conteúdo falha
   * (limpeza imediata) ou quando um arquivo é removido de verdade. */
  excluirObjeto(chave: string): Promise<void>;

  /** Monta a URL pública de leitura a partir da chave - string pura,
   * nenhuma chamada de rede (o bucket é público: nenhum arquivo do sistema é
   * secreto, §8.1). */
  montarUrlPublica(chave: string): string;
}
