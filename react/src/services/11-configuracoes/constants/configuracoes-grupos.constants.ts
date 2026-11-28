// Agrupamento de configurações por assunto: mesmo espírito da tradução de permissões
// (permissao-nomes-amigaveis.constants.ts), puramente camada de exibição, sem coluna nova no banco. A tabela
// `configuracoes` crua (todas juntas, sem contexto) vira uma lista organizada por tema: um admin não deveria
// precisar saber o que é "prazo_maximo_campanha_dias" para entender que aquilo é sobre CAMPANHA.
//
// Se uma chave nova nascer sem entrada aqui, cai no grupo "Outras": nunca quebra a tela, só fica sem
// organização até alguém lembrar de classificar.
const GRUPO_CONFIGURACAO: Record<string, string> = {
  // Interruptores das tarefas automáticas (tarefas-automaticas.constants.ts).
  tarefa_encerrar_campanhas_ligada: 'Tarefas automáticas',
  tarefa_repasse_ligada: 'Tarefas automáticas',
  tarefa_devolucao_ligada: 'Tarefas automáticas',
  tarefa_conferencia_ligada: 'Tarefas automáticas',
  tarefa_envio_email_ligada: 'Tarefas automáticas',
  teste_pagamento_automatico_ligado: 'Tarefas automáticas',
  // Campo de Testes: até onde a Caixa de E-mails (T6) foi limpa (o Limpar a caixa grava).
  teste_caixa_email_limpa_ate_id: 'Campo de Testes',
  // Moderação: cor do tempo de espera nas filas (coluna "esperando").
  espera_atencao_dias: 'Moderação',
  espera_critica_dias: 'Moderação',
  // Segurança
  limite_tentativas_login: 'Segurança',
  bloqueio_login_minutos: 'Segurança',
  suspensao_usuario_opcoes_dias: 'Segurança',
  // Validade da sessão/token: configuráveis pelo Painel Admin (não são constantes fixas em
  // 3-auth/constants/auth.constants.ts).
  refresh_token_dias_validade: 'Segurança',
  sessao_painel_horas_validade: 'Segurança',
  verificacao_email_horas_validade: 'Segurança',
  conta_exclusao_carencia_dias: 'Segurança',
  recuperacao_senha_minutos_validade: 'Segurança',
  // Financeiro
  taxa_plataforma_padrao: 'Financeiro',
  taxa_minima_repasse: 'Financeiro',
  meta_minima_campanha: 'Financeiro',
  valor_minimo_contribuicao: 'Financeiro',
  taxa_pagamento_pix: 'Financeiro',
  taxa_pagamento_boleto: 'Financeiro',
  boleto_habilitado: 'Financeiro',
  boleto_vencimento_dias: 'Financeiro',
  cartao_habilitado: 'Financeiro',
  valor_minimo_contribuicao_cartao: 'Financeiro',
  valor_maximo_contribuicao_cartao: 'Financeiro',
  taxa_cartao_percentual: 'Financeiro',
  taxa_cartao_fixa: 'Financeiro',
  cartao_dias_liberacao: 'Financeiro',
  pix_validade_horas: 'Financeiro',
  // Pagamentos: ritmo dos processos automáticos de repasse, devolução e conferência com o provedor.
  repasse_carencia_dias: 'Pagamentos',
  repasse_lease_minutos: 'Pagamentos',
  repasse_max_tentativas: 'Pagamentos',
  repasse_backoff_base_minutos: 'Pagamentos',
  repasse_backoff_max_minutos: 'Pagamentos',
  estorno_prazo_pix_dias: 'Pagamentos',
  estorno_max_tentativas: 'Pagamentos',
  estorno_backoff_base_minutos: 'Pagamentos',
  estorno_backoff_max_minutos: 'Pagamentos',
  reconciliacao_limite_minutos: 'Pagamentos',
  reconciliacao_intervalo_minutos: 'Pagamentos',
  reconciliacao_orfa_minutos: 'Pagamentos',
  cancelamento_cobranca_intervalo_minutos: 'Pagamentos',
  webhook_reprocessar_espera_minutos: 'Pagamentos',
  webhook_reprocessar_horas: 'Pagamentos',
  // E-mail: ritmo do worker de envio (nest/src/4-mail).
  email_lease_minutos: 'E-mail',
  email_max_tentativas: 'E-mail',
  email_backoff_base_minutos: 'E-mail',
  email_backoff_max_minutos: 'E-mail',
  // Campanha
  prazo_minimo_campanha_dias: 'Campanha',
  prazo_sugerido_campanha_dias: 'Campanha',
  lembrete_fim_campanha_horas: 'Campanha',
  prazo_maximo_campanha_dias: 'Campanha',
  limite_campanhas_simultaneas: 'Campanha',
  limite_endossos_campanha: 'Campanha',
  limite_denuncias_24h: 'Campanha',
  janela_denuncias_horas: 'Campanha',
  limite_caracteres_descricao_campanha: 'Campanha',
  limite_caracteres_conteudo_atualizacao: 'Campanha',
  limite_caracteres_relato_denuncia: 'Campanha',
  limite_caracteres_justificativa_denuncia: 'Campanha',
  limite_caracteres_contestacao: 'Campanha',
  limite_caracteres_justificativa_rejeicao: 'Campanha',
  limite_caracteres_comentario: 'Campanha',
  limite_caracteres_justificativa_encerramento: 'Campanha',
  limite_caracteres_descricao_recompensa: 'Campanha',
  orcamento_min_itens: 'Campanha',
  orcamento_max_itens: 'Campanha',
  cronograma_min_marcos: 'Campanha',
  cronograma_max_marcos: 'Campanha',
  limite_caracteres_descricao_orcamento: 'Campanha',
  limite_caracteres_descricao_marco: 'Campanha',
  limite_links_academicos_perfil: 'Campanha',
  instituicao_minimo_usos_sugestao: 'Campanha',
  // Pontuação / Reputação
  score_minimo_campanha: 'Pontuação / Reputação',
  score_denuncias_para_zerar: 'Pontuação / Reputação',
  score_frequencia_esperada_mensal: 'Pontuação / Reputação',
  // Arquivo: limites de upload configuráveis.
  arquivo_tamanho_minimo_bytes: 'Arquivo',
  arquivo_tamanho_maximo_imagem_bytes: 'Arquivo',
  arquivo_tamanho_maximo_documento_bytes: 'Arquivo',
  arquivo_cota_bytes_por_usuario: 'Arquivo',
  arquivo_limite_uploads_janela: 'Arquivo',
  arquivo_janela_limite_uploads_minutos: 'Arquivo',
  arquivo_intervalo_minimo_segundos: 'Arquivo',
  // Geral
  email_suporte: 'Geral',
  notificar_novas_campanhas: 'Geral',
};

const ORDEM_GRUPOS = ['Segurança', 'Financeiro', 'Pagamentos', 'E-mail', 'Tarefas automáticas', 'Campanha', 'Moderação', 'Pontuação / Reputação', 'Arquivo', 'Geral', 'Campo de Testes', 'Outras'];

export function grupoConfiguracao(chave: string): string {
  return GRUPO_CONFIGURACAO[chave] ?? 'Outras';
}

// Agrupa e já devolve na ORDEM certa pra exibir (nunca "Outras" primeiro,
// mesmo que ela tenha o maior número de linhas num banco com chaves novas
// ainda não classificadas).
//
// Genérico de propósito (fase 1 - `type/` ainda não existe, fase 2) - só
// exige que o item tenha `chave`, preserva o resto do formato de quem
// chamar (ex.: quando dashboard-regras-negocio.tsx for tipado na fase 6,
// isto já aceita ConfiguracoesResponse[] sem precisar mudar nada aqui).
export function agruparConfiguracoes<T extends { chave: string }>(
  configuracoes: T[],
): { grupo: string; itens: T[] }[] {
  const mapa = new Map<string, T[]>();
  for (const config of configuracoes) {
    const grupo = grupoConfiguracao(config.chave);
    const itensDoGrupo = mapa.get(grupo) ?? [];
    itensDoGrupo.push(config);
    mapa.set(grupo, itensDoGrupo);
  }
  return ORDEM_GRUPOS.filter((grupo) => mapa.has(grupo)).map((grupo) => ({
    grupo,
    itens: mapa.get(grupo) ?? [],
  }));
}
