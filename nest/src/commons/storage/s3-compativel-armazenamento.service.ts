import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SEGUNDOS_EXPIRACAO_UPLOAD } from './storage.constants';
import type {
  ArmazenamentoService,
  InfoObjeto,
  ParametrosUploadPreAssinado,
  UploadPreAssinado,
} from './storage.service.interface';

// Serve qualquer provedor que fale S3 (Supabase Storage, R2, B2, AWS, MinIO): trocar é só mudar STORAGE_* no
// .env. Usa o SDK da AWS apenas como cliente do protocolo.
@Injectable()
export class S3CompativelArmazenamentoService implements ArmazenamentoService {
  // Client e config montados sob demanda, não no constructor: o provider nasce no boot, e STORAGE_* faltando no
  // .env derrubaria o Nest inteiro. Assim, só a rota de arquivo falha.
  private clienteCache: S3Client | null = null;
  private bucketCache: string | null = null;
  private urlPublicaBaseCache: string | null = null;

  constructor(private readonly config: ConfigService) {}

  private get client(): S3Client {
    this.garantirConfigurado();
    return this.clienteCache!;
  }

  private get bucket(): string {
    this.garantirConfigurado();
    return this.bucketCache!;
  }

  private get urlPublicaBase(): string {
    this.garantirConfigurado();
    return this.urlPublicaBaseCache!;
  }

  private garantirConfigurado(): void {
    if (this.clienteCache) {
      return;
    }

    const endpoint = this.variavelObrigatoria('STORAGE_ENDPOINT');
    const accessKeyId = this.variavelObrigatoria('STORAGE_ACCESS_KEY_ID');
    const secretAccessKey = this.variavelObrigatoria(
      'STORAGE_SECRET_ACCESS_KEY',
    );
    this.bucketCache = this.variavelObrigatoria('STORAGE_BUCKET');
    this.urlPublicaBaseCache = this.variavelObrigatoria(
      'STORAGE_PUBLIC_BASE_URL',
    ).replace(/\/+$/, '');

    this.clienteCache = new S3Client({
      endpoint,
      // B2 e R2 não usam região de verdade (é um conceito da AWS) mas a
      // lib exige o campo - 'auto' funciona nos dois; STORAGE_REGION
      // continua configurável pra quem apontar isto pra AWS S3 real algum
      // dia (region importa de verdade lá).
      region: this.config.get<string>('STORAGE_REGION') ?? 'auto',
      credentials: { accessKeyId, secretAccessKey },
      // path-style (endpoint/bucket/chave) em vez de virtual-hosted
      // (bucket.endpoint/chave) - funciona sem configuração extra tanto em
      // B2 quanto em R2. Só desligar (via env) se um endpoint específico
      // exigir virtual-hosted.
      forcePathStyle:
        (this.config.get<string>('STORAGE_FORCE_PATH_STYLE') ?? 'true') ===
        'true',
    });
  }

  private variavelObrigatoria(nome: string): string {
    const valor = this.config.get<string>(nome);
    if (!valor) {
      throw new Error(
        `Variável de ambiente ${nome} não configurada - necessária para o ` +
          'módulo de armazenamento de arquivos (commons/storage). Ver ' +
          '.env.example.',
      );
    }
    return valor;
  }

  async gerarUploadPreAssinado(
    parametros: ParametrosUploadPreAssinado,
  ): Promise<UploadPreAssinado> {
    const comando = new PutObjectCommand({
      Bucket: this.bucket,
      Key: parametros.chave,
      ContentType: parametros.tipoMime,
      // Assinado junto com a URL: o navegador só consegue completar o PUT
      // mandando exatamente este tamanho - não dá pra "prometer" 800 KB e
      // subir 50 MB.
      ContentLength: parametros.tamanhoMaximoBytes,
      ...(parametros.contentDisposition
        ? { ContentDisposition: parametros.contentDisposition }
        : {}),
    });

    const urlUpload = await getSignedUrl(this.client, comando, {
      expiresIn: SEGUNDOS_EXPIRACAO_UPLOAD,
    });

    const cabecalhosObrigatorios: Record<string, string> = {
      'Content-Type': parametros.tipoMime,
    };
    if (parametros.contentDisposition) {
      cabecalhosObrigatorios['Content-Disposition'] =
        parametros.contentDisposition;
    }

    return {
      urlUpload,
      metodo: 'PUT',
      cabecalhosObrigatorios,
      expiraEm: new Date(Date.now() + SEGUNDOS_EXPIRACAO_UPLOAD * 1000),
    };
  }

  async obterInfoObjeto(chave: string): Promise<InfoObjeto> {
    try {
      const resposta = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: chave }),
      );
      return { existe: true, tamanhoBytes: resposta.ContentLength };
    } catch (erro) {
      if (this.eObjetoInexistente(erro)) {
        return { existe: false };
      }
      throw erro;
    }
  }

  async lerPrimeirosBytes(
    chave: string,
    quantidadeBytes: number,
  ): Promise<Buffer> {
    return this.lerBytes(chave, `bytes=0-${quantidadeBytes - 1}`);
  }

  async lerObjetoCompleto(chave: string): Promise<Buffer> {
    return this.lerBytes(chave);
  }

  // GET do objeto inteiro, ou só do trecho `range` ("bytes=0-15").
  private async lerBytes(chave: string, range?: string): Promise<Buffer> {
    const resposta = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: chave, Range: range }),
    );
    const bytes = await resposta.Body?.transformToByteArray();
    return Buffer.from(bytes ?? []);
  }

  async enviarObjeto(
    chave: string,
    bytes: Buffer,
    tipoMime: string,
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        Body: bytes,
        ContentType: tipoMime,
      }),
    );
  }

  async moverObjeto(chaveOrigem: string, chaveDestino: string): Promise<void> {
    // S3 (e compatíveis) não têm "mover" nativo - copy + delete é o padrão
    // aceito pra isso.
    const chaveOrigemCodificada = chaveOrigem
      .split('/')
      .map(encodeURIComponent)
      .join('/');
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: `${this.bucket}/${chaveOrigemCodificada}`,
        Key: chaveDestino,
      }),
    );
    await this.excluirObjeto(chaveOrigem);
  }

  async excluirObjeto(chave: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: chave }),
    );
  }

  montarUrlPublica(chave: string): string {
    return `${this.urlPublicaBase}/${chave}`;
  }

  private eObjetoInexistente(erro: unknown): boolean {
    const erroTipado = erro as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    // `erro` é `unknown` de verdade antes do `as` (cast, não prova) - `?.`
    // fica de propósito, mesma justificativa de
    // postgres-exception.filter.ts.
    return (
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      erroTipado?.name === 'NotFound' ||
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      erroTipado?.$metadata?.httpStatusCode === 404
    );
  }
}
