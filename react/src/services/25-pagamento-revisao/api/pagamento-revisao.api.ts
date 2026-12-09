import { tratarResposta } from '../../constant/api/http.util';
import { paraQueryString } from '../../constant/api/query-string.util';
import { TAMANHO_PAGINA_MAXIMO_API } from '../../constant/type/paginacao.type';
import type { AuthFetch } from '../../3-auth/type/auth.type';
import type {
  FiltroRevisaoPagamento,
  PagamentoRevisaoResponseAudit,
  PagamentoRevisaoResponseContribution,
  PagamentoRevisaoResponseEvent,
  PagamentoRevisaoResponseRefund,
  PagamentoRevisaoResponseTransfer,
  PagamentoRevisaoResponseTransferAttention,
} from '../type/pagamento-revisao.type';

// Espelha nest/src/25-pagamento-revisao (rotas /pagamento-admin/*). Quem pode ver e agir é decidido DENTRO das
// funções do banco, não por papel: as três filas (eventos, reembolsos manuais, repasses com atenção) exigem
// `evento_pagamento_visualizar`; as outras listas, a permissão escrita em cada uma; toda ação exige
// `pagamento_revisao_resolver` (sem a permissão, 403). Nenhuma ação move dinheiro: devolver à mão ou refazer uma
// transferência é trabalho de uma pessoa, no provedor; aqui só se registra o que foi decidido e se destrava o que
// estava parado.
const BASE = '/pagamento-admin';

const corpo = (dados: object) => ({ method: 'POST', body: JSON.stringify(dados) });

// Estas listagens devolvem uma lista simples (sem envelope) e cortam em `limite` (máximo 500; sem ele, o Nest usa 100
// ou 500, conforme a lista).
// As telas pedem o máximo e paginam no navegador, como o resto do painel. Se vier o máximo, pode haver mais: avisa
// no console em vez de mostrar uma fila que parece completa sem ser (mesma ideia de `desembrulharPaginado`).
function avisarSeTruncada<T>(rotulo: string) {
  return (linhas: T[]): T[] => {
    if (linhas.length >= TAMANHO_PAGINA_MAXIMO_API) {
      console.warn(`Fila de ${rotulo} no limite de ${TAMANHO_PAGINA_MAXIMO_API} linhas: pode haver mais itens do que os exibidos.`);
    }
    return linhas;
  };
}

export const pagamentoRevisaoApi = {
  // Webhooks que não terminaram com sucesso. Sem o payload (a API não o devolve de propósito).
  listarRevisoes: (authFetch: AuthFetch, filtro: FiltroRevisaoPagamento = {}): Promise<PagamentoRevisaoResponseEvent[]> =>
    authFetch(`${BASE}/revisoes${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API, ...filtro })}`)
      .then(tratarResposta<PagamentoRevisaoResponseEvent[]>)
      .then(avisarSeTruncada('eventos em revisão')),
  // Só evento ainda não processado (409 nos outros casos). Não muda contribuição nem repasse.
  resolverRevisao: (authFetch: AuthFetch, idEvento: number, observacao: string): Promise<void> =>
    authFetch(`${BASE}/revisoes/${idEvento}/resolver`, corpo({ observacao })).then(tratarResposta<void>),

  // Contribuições em `reembolso_manual`: o estorno automático desistiu e uma pessoa devolve pelo painel do provedor.
  listarReembolsosManuais: (authFetch: AuthFetch): Promise<PagamentoRevisaoResponseRefund[]> =>
    authFetch(`${BASE}/reembolsos-manuais${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API })}`)
      .then(tratarResposta<PagamentoRevisaoResponseRefund[]>)
      .then(avisarSeTruncada('reembolsos manuais')),
  // reembolso_manual -> devolvido, sempre com o valor inteiro, só se o provedor mostrar a devolução (409 sem ela).
  concluirReembolsoManual: (authFetch: AuthFetch, idContribuicao: number, valor: number, observacao: string): Promise<void> =>
    authFetch(`${BASE}/reembolsos-manuais/${idContribuicao}/concluir`, corpo({ valor, observacao })).then(tratarResposta<void>),

  // Repasses em erro, ou esperando o dono da campanha cadastrar a chave Pix.
  listarRepassesAtencao: (authFetch: AuthFetch): Promise<PagamentoRevisaoResponseTransferAttention[]> =>
    authFetch(`${BASE}/repasses/atencao${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API })}`)
      .then(tratarResposta<PagamentoRevisaoResponseTransferAttention[]>)
      .then(avisarSeTruncada('repasses que pedem atenção')),
  // erro -> pendente, depois de a causa ter sido corrigida (só repasse em erro; 409 nos outros casos).
  reenfileirarRepasse: (authFetch: AuthFetch, idRepasse: number, observacao: string): Promise<void> =>
    authFetch(`${BASE}/repasses/${idRepasse}/reenfileirar`, corpo({ observacao })).then(tratarResposta<void>),
  // erro -> concluido só com a confirmação do provedor, consultado pelo Nest na hora (409 sem ela).
  marcarRepassePago: (authFetch: AuthFetch, idRepasse: number, observacao: string): Promise<void> =>
    authFetch(`${BASE}/repasses/${idRepasse}/marcar-pago`, corpo({ observacao })).then(tratarResposta<void>),

  // Auditoria financeira, só leitura, a mais nova primeiro. Exige `auditoria_financeira_visualizar` (403 sem ela).
  listarAuditoria: (authFetch: AuthFetch): Promise<PagamentoRevisaoResponseAudit[]> =>
    authFetch(`${BASE}/auditoria-financeira${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API })}`)
      .then(tratarResposta<PagamentoRevisaoResponseAudit[]>)
      .then(avisarSeTruncada('auditoria financeira')),

  // Todas as contribuições, só leitura, a mais nova primeiro. Exige `contribuicao_visualizar_sensivel` (403 sem ela).
  listarContribuicoes: (authFetch: AuthFetch): Promise<PagamentoRevisaoResponseContribution[]> =>
    authFetch(`${BASE}/contribuicoes${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API })}`)
      .then(tratarResposta<PagamentoRevisaoResponseContribution[]>)
      .then(avisarSeTruncada('contribuições')),

  // Todos os repasses, só leitura, o mais novo primeiro. Exige `repasse_visualizar` (403 sem ela).
  listarRepasses: (authFetch: AuthFetch): Promise<PagamentoRevisaoResponseTransfer[]> =>
    authFetch(`${BASE}/repasses${paraQueryString({ limite: TAMANHO_PAGINA_MAXIMO_API })}`)
      .then(tratarResposta<PagamentoRevisaoResponseTransfer[]>)
      .then(avisarSeTruncada('repasses')),
};
