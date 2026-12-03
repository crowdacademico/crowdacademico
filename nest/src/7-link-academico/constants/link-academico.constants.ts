// Sem coluna sensível: a lista só documenta o que o service lê (o GRANT SELECT é o geral da tabela).
export const LINK_ACADEMICO_COLUNAS_SELECT = [
  'id_link_academico',
  'id_usuario',
  'id_tipolink',
  'ordem',
  'url',
  'rotulo',
] as const;
