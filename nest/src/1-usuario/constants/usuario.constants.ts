// Colunas de `usuario` liberadas pra leitura pública do app_nestjs (GRANT
// SELECT, 06_grants.sql) - só que aqui é a lista PÚBLICA, sem senha_hash de
// propósito (ver 3-auth/service/auth.service.login.ts pra onde senha_hash
// É lido, isoladamente, só ali). Mudou lá? Muda aqui também.
export const USUARIO_COLUNAS_SELECT = [
  'id_usuario',
  'nome',
  'email',
  'id_imagem_perfil',
  'criado_em',
  'deletado',
  'deletado_em',
  'deletado_por',
  'email_verificado',
  'tentativas_login_falhas',
  'bloqueado_ate',
  'ultimo_login_em',
  'ultimo_login_ip',
] as const;

// Custo do bcrypt da SENHA do usuário (create e update). Parâmetro de segurança puro, fixo de propósito
// (não é regra de produto); o do refresh token é outra constante (auth.constants.ts), mesmo valor.
export const CUSTO_BCRYPT_SENHA = 10;

// Quem pode ver a lista de usuários, a ficha e o histórico de login de outra pessoa: o admin
// (usuario_visualizar_sensivel) ou o atendimento (usuario_visualizar_atendimento: Suporte, Curador e Moderador). A mesma lista
// deixa ver se a conta ou o poder de pesquisador está suspenso. A de atendimento também lê os aceites de termo e os
// papéis (04, pol_usuario_termo_select e pol_usuariopapel_select). A fila de e-mails, com os links de verificação e
// de nova senha, continua fora dela (04, pol_notificacao_select).
export const PERMISSOES_VER_USUARIOS = [
  'usuario_visualizar_sensivel',
  'usuario_visualizar_atendimento',
] as const;
