// Dica (ⓘ) ao lado do nome de um item da Pontuação, quando o nome sozinho não diz de onde vem o ponto. Chave: o
// `nome` do item em score_config, o mesmo que calcular_score_perfil_academico (05) usa.
export const AJUDA_ITEM_SCORE: Readonly<Record<string, string>> = {
  instituicao: 'O campo "vínculo institucional" do perfil de pesquisador preenchido (não é link).',
  titulo: 'O campo "título acadêmico" do perfil de pesquisador preenchido (não é link).',
};

// Tamanho das colunas de score_rotulo (01_extensoes_enums_tabelas.sql): rotulo VARCHAR(50), descricao VARCHAR(255).
export const LIMITE_ROTULO_FAIXA_SCORE = 50;
export const LIMITE_DESCRICAO_FAIXA_SCORE = 255;
