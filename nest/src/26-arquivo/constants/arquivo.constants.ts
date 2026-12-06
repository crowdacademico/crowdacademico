// Lista FECHADA de tipos aceitos - SVG nunca entra aqui de propósito: um
// SVG pode conter <script> embutido, então aceitar upload de SVG num site
// com login é abrir um vetor de roubo de sessão pra qualquer visitante que
// abrir o arquivo (§8.4).
export const TIPOS_MIME_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type TipoMimePermitido = (typeof TIPOS_MIME_PERMITIDOS)[number];

// Os tipos que passam pelo sharp (tudo menos PDF), derivados da lista mestra acima.
export const TIPOS_IMAGEM_PERMITIDOS: readonly TipoMimePermitido[] =
  TIPOS_MIME_PERMITIDOS.filter((tipo) => tipo !== 'application/pdf');

export const EXTENSAO_POR_MIME: Record<TipoMimePermitido, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

// Só o padrão: o teto real vem de configuracoes (ConfiguracaoValorService), e este vale se a chave faltar.
export const TAMANHO_MAXIMO_BYTES_POR_MIME_PADRAO: Record<
  TipoMimePermitido,
  number
> = {
  'image/jpeg': 8 * 1024 * 1024,
  'image/png': 8 * 1024 * 1024,
  'image/webp': 8 * 1024 * 1024,
  'application/pdf': 5 * 1024 * 1024,
};

// Piso de sanidade: rejeita arquivo vazio/quase vazio cedo, com mensagem clara, em vez de deixar o `sharp` (ou
// o próprio provedor de armazenamento) falhar de um jeito confuso mais adiante no fluxo para um arquivo
// corrompido/de poucos bytes.
export const TAMANHO_MINIMO_BYTES_PADRAO = 100;

// Uma chave de configuracoes por família de tipo (imagem, documento).
export const CHAVE_CONFIG_TAMANHO_MINIMO = 'arquivo_tamanho_minimo_bytes';
const CHAVE_CONFIG_TAMANHO_MAXIMO_IMAGEM =
  'arquivo_tamanho_maximo_imagem_bytes';
const CHAVE_CONFIG_TAMANHO_MAXIMO_DOCUMENTO =
  'arquivo_tamanho_maximo_documento_bytes';

// Uma imagem (jpeg/png/webp) usa a chave de imagem; o único outro tipo
// aceito hoje (PDF) usa a de documento - ver TIPOS_MIME_PERMITIDOS.
export function chaveConfigTamanhoMaximo(tipoMime: TipoMimePermitido): string {
  return tipoMime === 'application/pdf'
    ? CHAVE_CONFIG_TAMANHO_MAXIMO_DOCUMENTO
    : CHAVE_CONFIG_TAMANHO_MAXIMO_IMAGEM;
}

// Teto fixo do @Max do DTO, só contra valor absurdo; o real, por tipo, vem de configuracoes no service. Fica bem
// acima dos padrões para não barrar um teto maior configurado pelo admin.
export const TAMANHO_MAXIMO_BYTES_ABSOLUTO = 100 * 1024 * 1024;

// Bytes suficientes pra conferir a assinatura mágica de todos os 4 tipos
// aceitos (o maior precisa de 12, WebP) - ver arquivo.util.signature.ts.
export const QUANTIDADE_BYTES_ASSINATURA = 16;

// Cota de armazenamento por usuário: nenhum teto POR ARQUIVO protege contra alguém subindo mil arquivos
// pequenos (com espaço total limitado, 20 contas maliciosas em 50MB cada já tomariam a cota inteira). Somado
// contra `arquivo.tamanho_bytes` (coluna `id_usuario_upload`, ver arquivo.service.confirm-upload.ts).
// DEFAULT, configurável via `configuracoes` (ver comentário do teto de tamanho acima).
export const COTA_BYTES_POR_USUARIO_PADRAO = 50 * 1024 * 1024;
export const CHAVE_CONFIG_COTA_BYTES_POR_USUARIO =
  'arquivo_cota_bytes_por_usuario';

// Limite de upload: no máximo N confirmados por janela (a cota de bytes não barra muitos arquivos pequenos) e um
// intervalo mínimo entre um e o próximo (barra script em loop). Conferidos em iniciar-upload contra arquivo.criado_em.
export const LIMITE_UPLOADS_JANELA_PADRAO = 20;
export const JANELA_LIMITE_UPLOADS_MINUTOS_PADRAO = 24 * 60;
export const INTERVALO_MINIMO_SEGUNDOS_PADRAO = 5;

export const CHAVE_CONFIG_LIMITE_UPLOADS_JANELA =
  'arquivo_limite_uploads_janela';
export const CHAVE_CONFIG_JANELA_LIMITE_UPLOADS_MINUTOS =
  'arquivo_janela_limite_uploads_minutos';
export const CHAVE_CONFIG_INTERVALO_MINIMO_SEGUNDOS =
  'arquivo_intervalo_minimo_segundos';

// Cada contexto tem um teto de redimensionamento em confirmar-upload (avatar pequeno, capa na largura da tela).
// Lista fechada: o cliente não escolhe um valor arbitrário.
export const CONTEXTOS_ARQUIVO = ['avatar', 'campanha', 'atualizacao'] as const;
export type ContextoArquivo = (typeof CONTEXTOS_ARQUIVO)[number];

export interface PerfilProcessamentoImagem {
  larguraMaxima: number;
  qualidadeWebp: number;
}

// Nenhuma tela do protótipo de interface usa avatar maior que 512px nem imagem de campanha/anexo de atualização
// maior que 1600px de largura útil, mesmo em tela cheia num monitor comum. Qualidade WebP 78-80 é visualmente
// quase indistinguível do original para exibição em tela.
export const PERFIL_PROCESSAMENTO_POR_CONTEXTO: Record<
  ContextoArquivo,
  PerfilProcessamentoImagem
> = {
  avatar: { larguraMaxima: 512, qualidadeWebp: 80 },
  campanha: { larguraMaxima: 1600, qualidadeWebp: 78 },
  atualizacao: { larguraMaxima: 1600, qualidadeWebp: 78 },
};
