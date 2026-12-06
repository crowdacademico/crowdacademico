import { Generated, Selectable } from 'kysely';
// Tipos do Kysely escritos à mão, só das tabelas usadas (DOCUMENTACAO_BACKEND.md §2.6). db.types.generated.ts é
// o espelho automático, e uma suíte do banco compara os dois. Coluna com DEFAULT fica "nunca nula" aqui.
export interface UsuarioTable {
  id_usuario: Generated<number>;
  nome: string;
  email: string;
  // NULL na conta criada pelo Google que ainda não tem senha.
  senha_hash: string | null;
  id_imagem_perfil: number | null;
  criado_em: Generated<Date>;
  deletado: Generated<boolean>;
  deletado_em: Date | null;
  deletado_por: number | null;
  // Prazo de carência: preenchida quando a exclusão vira definitiva (finalizar_exclusoes_vencidas, 03).
  anonimizado_em: Date | null;
  email_verificado: Generated<boolean>;
  tentativas_login_falhas: Generated<number>;
  bloqueado_ate: Date | null;
  ultimo_login_em: Date | null;
  ultimo_login_ip: string | null;
  // Espelham 01_extensoes_enums_tabelas.sql [01-D]. Suspensão de MODERAÇÃO (manual, com motivo), diferente de
  // `bloqueado_ate` acima (automático, por senha errada).
  suspenso_ate: Date | null;
  motivo_suspensao: string | null;
  suspenso_por: number | null;
  // Login com Google. Fica aqui para o espelho bater com o banco, mas o Nest não lê nem escreve a coluna
  // (fora dos GRANTs de coluna): só entrar_com_google(), no banco.
  google_sub: string | null;
}

export interface PapelTable {
  id_papel: Generated<number>;
  nome: string;
  // Espelha 01_extensoes_enums_tabelas.sql [01-B]. Estável, nunca editável pela API (diferente de `nome`); ver
  // o comentário completo lá sobre por que existe.
  codigo: string;
  // Para que serve o papel; editável pelo painel, como o nome.
  descricao: string | null;
  // Posição nas listas (1 = maior cargo). Só exibição; ver 01 [01-B].
  ordem_exibicao: number;
}

export interface PermissaoTable {
  id_permissao: Generated<number>;
  nome: string;
}

export interface PapelPermissaoTable {
  id_papel: number;
  id_permissao: number;
}

export interface UsuarioPapelTable {
  id_usuario: number;
  id_papel: number;
  // Espelha 01_extensoes_enums_tabelas.sql [01-B]. NULL = papel valendo normalmente.
  suspenso_ate: Date | null;
  motivo_suspensao: string | null;
  suspenso_por: number | null;
}

export interface SessaoTable {
  id_sessao: Generated<number>;
  id_usuario: number;
  refresh_token_hash: string;
  criado_em: Generated<Date>;
  expira_em: Date;
  revogado_em: Date | null;
  // TRUE quando a revogação veio da rotação (token trocado por um novo): só esse caso dispara a detecção de reuso.
  revogado_por_rotacao: Generated<boolean>;
  id_sessao_sucessora: number | null;
  ip: string | null;
  user_agent: string | null;
  // 'login' (senha digitada) ou 'refresh' (renovação silenciosa do token de acesso, a cada ~15min de uso), ver
  // auth.service.login.ts.
  origem: Generated<'login' | 'refresh'>;
}

// CREATE TYPE tipo_configuracao AS ENUM ('decimal','inteiro','texto','booleano','dinheiro') - 01
// Array em runtime (não só o tipo) pra ConfiguracoesRequestCreate validar
// com @IsIn(TIPOS_CONFIGURACAO) sem duplicar a lista de novo - um hardcoded
// só, o tipo é derivado dele, não o contrário.
export const TIPOS_CONFIGURACAO = [
  'decimal',
  'inteiro',
  'texto',
  'booleano',
  'dinheiro',
] as const;
export type TipoConfiguracao = (typeof TIPOS_CONFIGURACAO)[number];

export interface ConfiguracoesTable {
  id_config: Generated<number>;
  id_usuario: number | null;
  chave: string;
  valor: string | null;
  tipo: TipoConfiguracao;
  descricao: string | null;
  ativo: Generated<boolean>;
  // Espelha 01_extensoes_enums_tabelas.sql. Controla o que pol_config_select (04) libera para quem não tem
  // `configuracao_gerenciar`.
  publica: Generated<boolean>;
}

// CK_LOG_AUDITORIA_OPERACAO é CHECK, não ENUM, mas segue o padrão: array em runtime e tipo derivado dele.
export const OPERACOES_LOG_AUDITORIA = [
  'INSERT',
  'UPDATE',
  'DELETE',
  'EXPORT',
] as const;
export type OperacaoLogAuditoria = (typeof OPERACOES_LOG_AUDITORIA)[number];

// Espelha 01_extensoes_enums_tabelas.sql [01-L]. `id_log` é `Generated<string>`, não `<number>`: é BIGSERIAL
// (bigint), e o driver `pg` devolve bigint como STRING por padrão (evita perda de precisão em valores acima de
// 2^53); convertido para `number` só na hora de montar o LogAuditoriaResponse (log-auditoria.converter.ts),
// mesmo cuidado tomado com `COUNT(*)` em paginacao.util.ts.
export interface LogAuditoriaTable {
  id_log: Generated<string>;
  tabela: string;
  identidade_registro: string;
  operacao: OperacaoLogAuditoria;
  id_usuario_responsavel: number | null;
  campos_alterados: string[] | null;
  dados_anteriores: Record<string, unknown> | null;
  dados_novos: Record<string, unknown> | null;
  ocorrido_em: Generated<Date>;
}

// Uma versão vigente por tipo: cadastro (a conta, e reaceito a cada contribuição) e upgrade_pesquisador. tipo é
// Generated pelo DEFAULT, mas todo INSERT o passa explícito.
export const TIPOS_TERMO = ['cadastro', 'upgrade_pesquisador'] as const;
export type TipoTermo = (typeof TIPOS_TERMO)[number];

export interface TermosDeUsoTable {
  id_termo: Generated<number>;
  tipo: Generated<TipoTermo>;
  versao: string;
  conteudo: string;
  ativo: Generated<boolean>;
  criado_em: Generated<Date>;
}

export interface UsuarioTermoTable {
  id_usuario_termo: Generated<number>;
  id_usuario: number;
  id_termo: number;
  aceito_em: Generated<Date>;
  ip_aceite: string | null;
}

// Espelha 01_extensoes_enums_tabelas.sql, aceite_termo_contribuicao (gerada 1x por contribuição, UNIQUE em
// id_contribuicao).
export interface AceiteTermoContribuicaoTable {
  id_aceite_contrib: Generated<number>;
  id_contribuicao: number;
  id_termo: number;
  aceito_em: Generated<Date>;
  ip_aceite: string | null;
}

// Espelha 01_extensoes_enums_tabelas.sql (tabela area_conhecimento). `id_pai` auto-referenciado implementa a
// hierarquia de 2 níveis (grande área -> área) explicada no comentário da própria tabela no SQL; NULL = grande
// área raiz, preenchido = área de nível 2. Mesmo padrão de score_config (não modelada aqui, nenhum módulo a
// toca).
export interface AreaConhecimentoTable {
  id_area_conhecimento: Generated<number>;
  codigo_cnpq: string;
  nome: string;
  id_pai: number | null;
  ativo: Generated<boolean>;
}

// codigo é a chave lida por calcular_score_perfil_academico() (DOCUMENTACAO_BD.md [05-I-2]). dominio é array do
// Postgres (vem como string[]), NOT NULL com padrão vazio; regex é opcional.
export interface TipoLinkTable {
  id_tipolink: Generated<number>;
  codigo: string;
  nome: string;
  ativo: Generated<boolean>;
  regex: string | null;
  dominio: Generated<string[]>;
  permite_perfil: Generated<boolean>;
  permite_atualizacao: Generated<boolean>;
}

// Array em runtime para o @IsIn dos DTOs de motivo; o tipo é derivado dele.
export const TIPOS_MOTIVO_DENUNCIA = ['campanha', 'perfil'] as const;
export type TipoMotivoDenuncia = (typeof TIPOS_MOTIVO_DENUNCIA)[number];

// Array em runtime para o @IsIn do filtro da lista.
export const STATUS_ENCERRAMENTO = [
  'pendente',
  'aprovado',
  'rejeitado',
  'cancelado',
] as const;
export type StatusEncerramento = (typeof STATUS_ENCERRAMENTO)[number];

// Espelha 01_extensoes_enums_tabelas.sql (tabela solicitacao_encerramento). id_admin vazio num pedido aprovado =
// encerrado pelo próprio pesquisador, projeto cancelado (encerrar_campanha_sem_contribuicao, 03).
export interface SolicitacaoEncerramentoTable {
  id_solicitacao_encerramento: Generated<number>;
  id_campanha: number;
  id_admin: number | null;
  justificativa_pesquisador: string | null;
  justificativa_admin: string | null;
  status: Generated<StatusEncerramento>;
  solicitado_em: Generated<Date>;
  avaliado_em: Date | null;
}

// CREATE TYPE status_denuncia AS ENUM (...) - 01. Array em runtime para o @IsIn dos DTOs de denúncia.
export const STATUS_DENUNCIA = [
  'pendente',
  'em_analise',
  'resolvida',
  'improcedente',
] as const;
export type StatusDenuncia = (typeof STATUS_DENUNCIA)[number];

// CREATE TYPE status_contestacao AS ENUM (...) - 01. A contestação do score (RF-034), na própria denúncia.
export const STATUS_CONTESTACAO = ['pendente', 'aceita', 'recusada'] as const;
export type StatusContestacao = (typeof STATUS_CONTESTACAO)[number];

// Espelha 01_extensoes_enums_tabelas.sql (tabela denuncia). Exatamente um alvo (campanha ou perfil), pela
// CK_DENUNCIA_ALVO_XOR; quem julga só muda status e justificativa_moderacao (GRANT por coluna, 06).
export interface DenunciaTable {
  id_denuncia: Generated<number>;
  id_usuario: number;
  id_campanha_alvo: number | null;
  id_pesquisador_alvo: number | null;
  // Denúncia de comentário: o banco preenche o alvo e a cópia (fn_denuncia_comentario_preenche, 05).
  id_comentario: number | null;
  comentario_conteudo: Generated<string | null>;
  comentario_endossado: Generated<boolean | null>;
  comentario_id_campanha: Generated<number | null>;
  id_motivo: number;
  relato: string | null;
  status: Generated<StatusDenuncia>;
  justificativa_moderacao: string | null;
  // Quem julgou: só a trigger trg_denuncia_registra_julgador (05) grava; trava a contestação (92036).
  id_julgador: number | null;
  // Quando foi julgada: a mesma trigger grava junto com id_julgador.
  julgado_em: Date | null;
  // Quem decidiu a contestação: só decidir_contestacao (03) grava.
  id_julgador_contestacao: number | null;
  // Contestação (RF-034): só pelas funções contestar_denuncia e decidir_contestacao (03).
  contestacao: string | null;
  contestacao_status: StatusContestacao | null;
  contestada_em: Date | null;
  justificativa_contestacao: string | null;
  criado_em: Generated<Date>;
}

export interface MotivoDenunciaTable {
  id_motivo: Generated<number>;
  // NOT NULL: `descricao` é o único identificador legível do motivo (o catálogo não tem `codigo`,
  // diferente de `papel`/`tipo_link`).
  descricao: string;
  tipo: TipoMotivoDenuncia;
  ativo: Generated<boolean>;
}

// Espelha perfil_pesquisador. cpf_criptografado e cpf_hash são string; cifra e HMAC ficam em
// commons/seguranca/cpf-cifra.util.ts (DOCUMENTACAO_BD.md [01-D]).
export const TIPOS_VINCULO = ['institucional', 'independente'] as const;
export type TipoVinculo = (typeof TIPOS_VINCULO)[number];

export const TITULOS_ACADEMICOS = [
  'graduado',
  'especialista',
  'mestre',
  'doutor',
] as const;
export type TituloAcademico = (typeof TITULOS_ACADEMICOS)[number];

export const STATUS_PESQUISADOR = ['ativo', 'suspenso'] as const;
export type StatusPesquisador = (typeof STATUS_PESQUISADOR)[number];

export interface PerfilPesquisadorTable {
  id_usuario: number;
  cpf_criptografado: string;
  cpf_hash: string;
  tipo_vinculo: Generated<TipoVinculo>;
  vinculo_institucional: string | null;
  titulo_academico: TituloAcademico;
  status_pesquisador: Generated<StatusPesquisador>;
  ativado_em: Date | null;
  // Nunca escritos por INSERT/UPDATE direto do service - cache mantido só
  // por trg_perfil_recalcula_score/trg_perfil_update_recalcula_score (05).
  // Selecionados normalmente (fazem parte da resposta pública de perfil),
  // só não fazem parte de nenhum `.values()` de escrita.
  score_atual: Generated<number>;
  score_atualizado_em: Date | null;
  // Suspensão do PODER de pesquisador: nunca escritos por UPDATE direto (fora do GRANT, ver 06_grants.sql), só
  // via suspender_pesquisador()/reativar_pesquisador() (03). Selecionados normalmente por
  // PerfilPesquisadorServiceSuspend.buscarSuspensao.
  suspenso_ate: Date | null;
  motivo_suspensao: string | null;
  suspenso_por: number | null;
  // Chave Pix de recebimento do repasse (POST /conta-recebimento): cifrada, nunca sai inteira em resposta de API.
  tipo_chave_pix: TipoChavePix | null;
  chave_pix_criptografada: string | null;
  chave_pix_verificada_em: Date | null;
}

// Espelha 01_extensoes_enums_tabelas.sql (tabela link_academico).
export interface LinkAcademicoTable {
  id_link_academico: Generated<number>;
  id_usuario: number;
  id_tipolink: number;
  ordem: number | null;
  url: string;
  rotulo: string | null;
}

// Espelham 01_extensoes_enums_tabelas.sql (bloco [01-I] SCORE), lidas (nunca escritas diretamente) pelo módulo
// 6-perfil-pesquisador na consulta de score/dimensões: quem ESCREVE são as funções de 05_regras_negocio.sql
// (recalcular_score_pesquisador() e as 4 funções de dimensão), nunca o Nest.
export interface ScoreConfigTable {
  id_score_config: Generated<number>;
  nome: string;
  descricao: string | null;
  peso: string; // DECIMAL(5,2) - node-postgres devolve DECIMAL como string, mesmo cuidado de LogAuditoriaTable.id_log com BIGSERIAL
  id_pai: number | null;
  ativo: Generated<boolean>;
  criado_em: Generated<Date>;
  atualizado_em: Generated<Date>;
}

export interface ScoreRotuloTable {
  id_rotulo: Generated<number>;
  rotulo: string;
  descricao: string | null;
  score_minimo: number;
  score_maximo: number;
  ativo: Generated<boolean>;
  criado_em: Generated<Date>;
  atualizado_em: Generated<Date>;
}

export interface ScorePesquisadorTable {
  id_score_pesq: Generated<number>;
  id_usuario: number;
  id_score_config: number;
  id_rotulo: number | null;
  pontos_obtidos: number;
  score_total: number | null;
  calculado_em: Generated<Date>;
  motivo: string | null;
}

// Tabelas de campanha (DOCUMENTACAO_BD.md [01-E]). DECIMAL vem como string do node-postgres e só vira number
// no converter de cada módulo.
export const MODELOS_CAMPANHA = ['all-or-nothing', 'flexivel'] as const;
export type ModeloCampanha = (typeof MODELOS_CAMPANHA)[number];

export const STATUS_CAMPANHA = [
  'rascunho',
  'aguardando_aprovacao',
  'ativo',
  'sucesso',
  'nao_atingido',
  'rejeitado',
  'encerrado',
  'encerrado_moderacao',
] as const;
export type StatusCampanha = (typeof STATUS_CAMPANHA)[number];

export interface CampanhaTable {
  id_campanha: Generated<number>;
  id_usuario: number;
  id_admin: number | null;
  id_area_conhecimento: number;
  titulo: string;
  modelo: Generated<ModeloCampanha>;
  meta_financeira: string;
  valor_bruto_arrecadado: Generated<string>;
  taxa_plataforma: string | null;
  descricao: string | null;
  id_imagem_capa: number | null;
  capa_no_banner: Generated<boolean>;
  data_inicio: Date | null;
  data_fim: Date | null;
  status: Generated<StatusCampanha>;
  aprovado_em: Date | null;
  enviado_aprovacao_em: Date | null;
  encerrado_em: Date | null;
  video_apresentacao_url: string | null;
  criado_em: Generated<Date>;
}

// O motivo da rejeição só existe aqui; o histórico sobrevive à exclusão da campanha.
export interface HistoricoRejeicaoTable {
  id_rejeicao: Generated<number>;
  // Sem FK para campanha: o histórico sobrevive à exclusão da campanha. Por isso dono e título são gravados
  // AQUI, no instante da rejeição, e não lidos de campanha depois.
  id_campanha: number;
  id_usuario_dono: number;
  titulo_campanha: string;
  id_admin: number | null;
  justificativa: string | null;
  rejeitado_em: Generated<Date>;
}

export interface SeguirCampanhaTable {
  id_seg_campanha: Generated<number>;
  id_usuario: number;
  id_campanha: number;
  seguido_em: Generated<Date>;
}

// Espelha 01_extensoes_enums_tabelas.sql (tabela seguir_pesquisador). Usada por 16-seguir (RF-029) e pela exportação
// de dados do usuário (1-usuario).
export interface SeguirPesquisadorTable {
  id_seg_pesquisador: Generated<number>;
  id_usuario: number;
  id_pesquisador: number;
  seguido_em: Generated<Date>;
}

// CREATE TYPE status_notificacao AS ENUM (...) - 01. A fila de e-mails ([05-Q]): 27-notificacao mostra, 4-mail envia.
export const STATUS_NOTIFICACAO = [
  'pendente',
  'enviado',
  'falhou',
  'cancelado',
] as const;
export type StatusNotificacao = (typeof STATUS_NOTIFICACAO)[number];

// Canal de um aviso (notificacao.canal e modelo_mensagem.canal): 'interna' é o sino do painel.
export const CANAIS_NOTIFICACAO = ['email', 'interna'] as const;
export type CanalNotificacao = (typeof CANAIS_NOTIFICACAO)[number];

export interface NotificacaoTable {
  id_notificacao: Generated<number>;
  id_usuario: number | null;
  canal: Generated<CanalNotificacao>;
  // NULL só no sino (CK_NOTIFICACAO_CANAL).
  email_destinatario: string | null;
  tipo_evento: string;
  status: Generated<StatusNotificacao>;
  tentativas: Generated<number>;
  criado_em: Generated<Date>;
  enviado_em: Date | null;
  ultimo_erro: string | null;
  // O que o texto do e-mail precisa (nome, título da campanha...); um link com token vai cifrado em "segredo".
  dados: Generated<Record<string, unknown>>;
  assunto: string | null;
  proxima_tentativa_em: Generated<Date>;
  provedor: string | null;
  id_mensagem_provedor: string | null;
  lida_em: Date | null;
}

// O texto de cada aviso, por evento e canal ([01-D]); o admin muda titulo, corpo e ativo.
export interface ModeloMensagemTable {
  id_modelo_mensagem: Generated<number>;
  tipo_evento: string;
  canal: CanalNotificacao;
  titulo: string;
  corpo: string;
  ativo: Generated<boolean>;
  obrigatoria: Generated<boolean>;
  atualizado_em: Generated<Date>;
}

// CREATE TYPE meio_pagamento AS ENUM ('pix','cartao_credito','cartao_debito','boleto') - 01
export const MEIOS_PAGAMENTO = [
  'pix',
  'cartao_credito',
  'cartao_debito',
  'boleto',
] as const;
export type MeioPagamento = (typeof MEIOS_PAGAMENTO)[number];

// CREATE TYPE status_contribuicao AS ENUM (...) - 01
export const STATUS_CONTRIBUICAO = [
  'pendente',
  'confirmado',
  'repassado',
  'a_devolver',
  'devolvido',
  'reembolsado',
  'erro',
  'expirado',
  'reembolso_manual',
] as const;
export type StatusContribuicao = (typeof STATUS_CONTRIBUICAO)[number];

// Espelha 01_extensoes_enums_tabelas.sql (tabela contribuicao), sem módulo Nest próprio ainda (22-contribuicao
// vazio, trava no gateway de pagamento). Primeiro consumidor: exportação de dados do usuário (1-usuario), só
// leitura; nenhuma escrita fica sem o módulo.
export interface ContribuicaoTable {
  id_contribuicao: Generated<number>;
  id_campanha: number;
  id_usuario: number | null;
  valor: string;
  meio_pagamento: MeioPagamento;
  status: Generated<StatusContribuicao>;
  anonima: Generated<boolean>;
  id_transacao_api: string | null;
  criado_em: Generated<Date>;
  token_sessao: Generated<string>;
  provedor: Generated<string>;
  tentativas_estorno: Generated<number>;
  proxima_tentativa_estorno_em: Date | null;
  reconciliada_em: Date | null;
  cobranca_cancelada_em: Date | null;
  // trg_contribuicao_define_taxa_pagamento (05) grava a estimada; ajustar_tarifa_pix (05) corrige para a real.
  taxa_pagamento: Generated<string>;
  // Quando o provedor liberou o dinheiro (só cartão; Pix fica NULL). Escrito só por aplicar_evento_pagamento (05).
  dinheiro_liberado_em: Date | null;
  id_repasse: number | null;
  // RF-041: quando quem apoiou confirmou que entendeu o modelo flexível (NULL no Tudo ou Nada).
  ciencia_modelo_em: Date | null;
  // Quando quem apoiou desistiu (desistir_contribuicao, 05): só essa devolução tira do Mural dos apoiadores.
  desistida_em: Date | null;
}

// Espelha 01_extensoes_enums_tabelas.sql (tabela repasse). Só leitura no Nest: quem cria e muda repasse são as funções
// SECURITY DEFINER de 05 (fechamento, worker de repasse).
export type StatusRepasse = 'pendente' | 'processando' | 'concluido' | 'erro';

export interface RepasseTable {
  id_repasse: Generated<number>;
  id_campanha: number;
  valor_bruto: string;
  valor_liquido: string;
  meta_atingida: Generated<boolean>;
  criado_em: Generated<Date>;
  repassado_em: Date | null;
  taxa_relativa: string | null;
  status: Generated<StatusRepasse>;
  provedor: string | null;
  id_transferencia_api: string | null;
  chave_idempotencia: Generated<string>;
  tentativas_transferencia: Generated<number>;
  proxima_tentativa_em: Date | null;
}

// Espelha o enum tipo_chave_pix (01), usado em perfil_pesquisador.tipo_chave_pix.
export const TIPOS_CHAVE_PIX = [
  'cpf',
  'cnpj',
  'email',
  'telefone',
  'aleatoria',
] as const;
export type TipoChavePix = (typeof TIPOS_CHAVE_PIX)[number];

export interface AtualizacaoCampanhaTable {
  id_atualizacao: Generated<number>;
  id_campanha: number;
  titulo: string;
  conteudo: string;
  publicado_em: Generated<Date>;
  ativo: Generated<boolean>;
  ocultada_moderacao: Generated<boolean>;
  motivo_moderacao: string | null;
}

export interface OrcamentoCampanhaTable {
  id_orcamento: Generated<number>;
  id_campanha: number;
  categoria: string;
  descricao: string | null;
  valor: string;
  ordem: Generated<number>;
  criado_em: Generated<Date>;
}

export interface MarcoCronogramaTable {
  id_marco: Generated<number>;
  id_campanha: number;
  titulo: string;
  descricao: string | null;
  data_prevista: Date;
  ordem: Generated<number>;
  criado_em: Generated<Date>;
}

export interface ComentarioTable {
  id_comentario: Generated<number>;
  id_campanha: number;
  id_pesquisador: number | null;
  conteudo: string;
  endossado: Generated<boolean>;
  criado_em: Generated<Date>;
  ordem_endosso: number | null;
  ativo: Generated<boolean>;
  bloqueado: Generated<boolean>;
}

export interface RecompensaTable {
  id_recompensa: Generated<number>;
  id_campanha: number;
  descricao: string | null;
  valor_minimo: string;
  ativo: Generated<boolean>;
  criado_em: Generated<Date>;
}

// Satélites de atualizacao_campanha/recompensa ([01-F]/[01-G]), dobrados dentro dos módulos
// 15-atualizacao-campanha/18-recompensa: nenhuma das 4 tem pasta numerada própria.
export interface LinkAtualizacaoTable {
  id_link_atualizacao: Generated<number>;
  id_atualizacao: number;
  id_tipolink: number;
  ordem: number | null;
  url: string;
}

// chave, não URL: a URL é montada com STORAGE_PUBLIC_BASE_URL, então trocar de provedor não exige UPDATE.
export interface ArquivoTable {
  id_arquivo: Generated<number>;
  chave: string;
  nome_original: string;
  tipo_mime: string;
  tamanho_bytes: number;
  id_usuario_upload: number | null;
  criado_em: Generated<Date>;
  ativo: Generated<boolean>;
  desativado_em: Date | null;
}

// id_arquivo aqui referencia uma linha da tabela `arquivo` (módulo 26-arquivo); os endpoints de vínculo
// (INSERT/UPDATE da tabela de associação em si) podem ser testados isoladamente, e o fluxo de ponta a ponta é
// upload real -> vínculo -> exibição.
export interface ArquivoAtualizacaoTable {
  id_arq_atu: Generated<number>;
  id_arquivo: number;
  id_atualizacao: number;
}

export interface VerificacaoEmailTable {
  id_verificacao: Generated<number>;
  id_usuario: number;
  // SHA-256, não bcrypt: confirmar_email_por_token() busca por igualdade.
  token_hash: string;
  criado_em: Generated<Date>;
  expira_em: Date;
  confirmado_em: Date | null;
}

// Mesmo hash determinístico (SHA-256) de VerificacaoEmailTable: redefinir_senha_por_token() (03, [03-O]) busca por
// igualdade.
export interface RecuperacaoSenhaTable {
  id_recuperacao: Generated<number>;
  id_usuario: number;
  token_hash: string;
  criado_em: Generated<Date>;
  expira_em: Date;
  usado_em: Date | null;
}

export interface DB {
  usuario: UsuarioTable;
  papel: PapelTable;
  permissao: PermissaoTable;
  papel_permissao: PapelPermissaoTable;
  usuario_papel: UsuarioPapelTable;
  sessao: SessaoTable;
  configuracoes: ConfiguracoesTable;
  log_auditoria: LogAuditoriaTable;
  termos_de_uso: TermosDeUsoTable;
  usuario_termo: UsuarioTermoTable;
  aceite_termo_contribuicao: AceiteTermoContribuicaoTable;
  verificacao_email: VerificacaoEmailTable;
  recuperacao_senha: RecuperacaoSenhaTable;
  area_conhecimento: AreaConhecimentoTable;
  tipo_link: TipoLinkTable;
  motivo_denuncia: MotivoDenunciaTable;
  denuncia: DenunciaTable;
  solicitacao_encerramento: SolicitacaoEncerramentoTable;
  perfil_pesquisador: PerfilPesquisadorTable;
  link_academico: LinkAcademicoTable;
  score_config: ScoreConfigTable;
  score_rotulo: ScoreRotuloTable;
  score_pesquisador: ScorePesquisadorTable;
  campanha: CampanhaTable;
  historico_rejeicao: HistoricoRejeicaoTable;
  seguir_campanha: SeguirCampanhaTable;
  seguir_pesquisador: SeguirPesquisadorTable;
  contribuicao: ContribuicaoTable;
  repasse: RepasseTable;
  atualizacao_campanha: AtualizacaoCampanhaTable;
  orcamento_campanha: OrcamentoCampanhaTable;
  marco_cronograma: MarcoCronogramaTable;
  comentario: ComentarioTable;
  recompensa: RecompensaTable;
  notificacao: NotificacaoTable;
  modelo_mensagem: ModeloMensagemTable;
  link_atualizacao: LinkAtualizacaoTable;
  arquivo: ArquivoTable;
  arquivo_atualizacao: ArquivoAtualizacaoTable;
}

// Entidades: a forma de uma linha LIDA de cada tabela (Selectable tira o Generated<>), com o nome que os converters
// usam. Moravam cada uma num arquivo entity/<nome>.entity.ts de uma linha só; ficam aqui, junto da planta.
// UsuarioEntity nunca traz senha_hash na prática: os SELECT usam USUARIO_COLUNAS_SELECT
// (1-usuario/constants/usuario.constants.ts).
export type UsuarioEntity = Selectable<UsuarioTable>;
export type PerfilPesquisadorEntity = Selectable<PerfilPesquisadorTable>;
export type LinkAcademicoEntity = Selectable<LinkAcademicoTable>;
export type CampanhaEntity = Selectable<CampanhaTable>;
export type DenunciaEntity = Selectable<DenunciaTable>;
export type SolicitacaoEncerramentoEntity =
  Selectable<SolicitacaoEncerramentoTable>;
export type OrcamentoCampanhaEntity = Selectable<OrcamentoCampanhaTable>;
export type MarcoCronogramaEntity = Selectable<MarcoCronogramaTable>;
export type AtualizacaoCampanhaEntity = Selectable<AtualizacaoCampanhaTable>;
export type ArquivoAtualizacaoEntity = Selectable<ArquivoAtualizacaoTable>;
export type LinkAtualizacaoEntity = Selectable<LinkAtualizacaoTable>;
export type SeguirCampanhaEntity = Selectable<SeguirCampanhaTable>;
export type SeguirPesquisadorEntity = Selectable<SeguirPesquisadorTable>;
export type NotificacaoEntity = Selectable<NotificacaoTable>;
export type ModeloMensagemEntity = Selectable<ModeloMensagemTable>;
export type RecompensaEntity = Selectable<RecompensaTable>;
export type ComentarioEntity = Selectable<ComentarioTable>;
