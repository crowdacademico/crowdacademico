// Espelha o limite físico da coluna `nome VARCHAR(100)` de `area_conhecimento`
// (01_extensoes_enums_tabelas.sql): não é regra de negócio ajustável (por isso não mora em `configuracoes`), é
// o tamanho real da coluna no banco. Compartilhado entre Criar e Alterar: se a coluna crescer um dia, corrige
// aqui e os dois formulários acompanham juntos.
export const LIMITE_NOME_AREA_CONHECIMENTO = 100;

// Formato do código CNPq sem o dígito verificador (RF-050, "X.YY.00.00"): a grande área com 1 dígito e mais três
// níveis de 2 (ex.: '1.03.00.00'). A mesma regra do Nest (area-conhecimento.request-create.ts).
export const REGEX_CODIGO_CNPQ = /^\d\.\d{2}\.\d{2}\.\d{2}$/;
