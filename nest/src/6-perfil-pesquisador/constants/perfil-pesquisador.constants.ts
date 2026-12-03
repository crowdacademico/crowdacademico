// Colunas do GRANT SELECT (DOCUMENTACAO_BD.md [06-D-1]). O CPF cifrado entra para o backend; quem decide se ele
// sai na resposta é o converter.
export const PERFIL_PESQUISADOR_COLUNAS_SELECT = [
  'id_usuario',
  'cpf_criptografado',
  'cpf_hash',
  'tipo_vinculo',
  'vinculo_institucional',
  'titulo_academico',
  'status_pesquisador',
  'ativado_em',
  'score_atual',
  'score_atualizado_em',
] as const;

// As mesmas colunas com o nome da tabela na frente: nas consultas com JOIN em usuario, id_usuario ficaria ambíguo.
export const PERFIL_PESQUISADOR_COLUNAS_SELECT_QUALIFICADAS =
  PERFIL_PESQUISADOR_COLUNAS_SELECT.map(
    (coluna) => `perfil_pesquisador.${coluna}` as const,
  );
