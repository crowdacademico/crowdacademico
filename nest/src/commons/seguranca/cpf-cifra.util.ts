// CPF cifrado (AES-256-GCM, reversível: o provedor de pagamento precisa dele) e índice cego (HMAC, determinístico: para
// UNIQUE e busca, o que a cifra não permite). Cifrado no Node e não no Postgres para a chave nunca sair do processo do
// Nest; nenhuma regra do banco lê o CPF. Ver DOCUMENTACAO_BD.md [01-D].
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'crypto';

const ALGORITMO_CIFRA = 'aes-256-gcm';
const TAMANHO_IV_BYTES = 12; // recomendado pelo próprio node:crypto pra GCM
const VERSAO_FORMATO = 'v1';

// SHA-256 da string do .env, não a string crua - AES-256 exige uma chave de
// EXATAMENTE 32 bytes, e uma frase-segredo digitada à mão (mesmo padrão do
// JWT_SECRET) quase nunca tem 32 bytes de propósito. Hash determinístico
// resolve isso sem exigir que quem configurar o ambiente conte caracteres.
function chaveDeCifra(): Buffer {
  const segredo = process.env.CPF_ENCRYPTION_KEY;
  if (!segredo) {
    throw new Error(
      'CPF_ENCRYPTION_KEY não definida no .env - obrigatória para cifrar/decifrar CPF. Ver DOCUMENTACAO_BD.md, seção perfil_pesquisador.',
    );
  }
  return createHash('sha256').update(segredo).digest();
}

// HMAC aceita chave de qualquer tamanho nativamente - sem hash extra aqui,
// diferente da chave de cifra acima (que tem uma exigência rígida de 32
// bytes que o HMAC não tem).
function chaveDeIndice(): string {
  const segredo = process.env.CPF_INDEX_KEY;
  if (!segredo) {
    throw new Error(
      'CPF_INDEX_KEY não definida no .env - obrigatória para o índice cego (cpf_hash). Precisa ser DIFERENTE de CPF_ENCRYPTION_KEY (ver DOCUMENTACAO_BD.md sobre por quê).',
    );
  }
  return segredo;
}

// Só dígitos - "123.456.789-09" e "12345678909" viram o mesmo valor antes de
// cifrar/indexar, senão o mesmo CPF gera cpf_hash diferente dependendo de
// como foi digitado, quebrando o UNIQUE na prática.
export function normalizarCpf(cpfBruto: string): string {
  return cpfBruto.replace(/\D/g, '');
}

// Formato "v1:<iv>:<tag>:<ciphertext>" em base64. O v1 é a versão da receita: uma futura convive na mesma coluna.
export function cifrarCpf(cpfNormalizado: string): string {
  const iv = randomBytes(TAMANHO_IV_BYTES);
  const cifrador = createCipheriv(ALGORITMO_CIFRA, chaveDeCifra(), iv);
  const cifrado = Buffer.concat([
    cifrador.update(cpfNormalizado, 'utf8'),
    cifrador.final(),
  ]);
  const tag = cifrador.getAuthTag();
  return [
    VERSAO_FORMATO,
    iv.toString('base64'),
    tag.toString('base64'),
    cifrado.toString('base64'),
  ].join(':');
}

export function decifrarCpf(valorSalvo: string): string {
  const partes = valorSalvo.split(':');
  if (partes.length !== 4 || partes[0] !== VERSAO_FORMATO) {
    throw new Error(
      `cpf_criptografado num formato desconhecido (esperava prefixo "${VERSAO_FORMATO}:"): "${valorSalvo.slice(0, 20)}...". ` +
        'Se isto veio do seed antigo (placeholder tipo "enc_cpf_001"), o seed precisa ser regravado com valores cifrados de verdade - ver DOCUMENTACAO_BD.md.',
    );
  }
  const [, ivBase64, tagBase64, cifradoBase64] = partes;
  const decifrador = createDecipheriv(
    ALGORITMO_CIFRA,
    chaveDeCifra(),
    Buffer.from(ivBase64, 'base64'),
  );
  decifrador.setAuthTag(Buffer.from(tagBase64, 'base64'));
  const decifrado = Buffer.concat([
    decifrador.update(Buffer.from(cifradoBase64, 'base64')),
    decifrador.final(),
  ]);
  return decifrado.toString('utf8');
}

// CPF mascarado no padrão do mercado: só os 6 dígitos do meio, "***.456.789-**", o mesmo formato que o Asaas
// devolve. Identifica o bastante para conferir uma pessoa sem expor o número inteiro. Recebe o CPF já decifrado
// (11 dígitos); a máscara é feita aqui no Nest, então o número inteiro nunca chega à tela de quem não pode vê-lo.
export function mascararCpf(cpf: string): string {
  const digitos = cpf.replace(/\D/g, '');
  if (digitos.length !== 11) return '***.***.***-**';
  return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
}

// HMAC, não SHA-256 puro: CPF tem só 10^9 combinações, e sem chave daria para pré-calcular todos os hashes.
export function calcularHashCpf(cpfNormalizado: string): string {
  return createHmac('sha256', chaveDeIndice())
    .update(cpfNormalizado)
    .digest('hex');
}

// O CPF digitado pronto para gravar: normalizado (só dígitos), cifrado (cpf_criptografado) e o índice cego (cpf_hash).
export function prepararCpfParaGravar(cpfBruto: string): {
  normalizado: string;
  criptografado: string;
  hash: string;
} {
  const normalizado = normalizarCpf(cpfBruto);
  return {
    normalizado,
    criptografado: cifrarCpf(normalizado),
    hash: calcularHashCpf(normalizado),
  };
}
