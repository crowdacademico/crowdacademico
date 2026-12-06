// Token de injeção - todo consumidor (26-arquivo, e futuramente qualquer
// outro módulo) usa @Inject(ARMAZENAMENTO_SERVICE) contra a INTERFACE
// ArmazenamentoService, nunca a classe concreta. Mesmo padrão de PG_POOL
// em commons/database/database.constants.ts.
export const ARMAZENAMENTO_SERVICE = 'ARMAZENAMENTO_SERVICE';

// Pasta só por nome de chave: a regra de ciclo de vida do bucket apaga o que sobra em pendente/
// (DOCUMENTACAO_BACKEND.md §8.8).
export const PASTA_PENDENTE = 'pendente/';
export const PASTA_PUBLICO = 'publico/';

// URL pré-assinada de upload vale por isto - curto o bastante pra não
// sobrar muito tempo de janela de abuso, longo o bastante pra cobrir uma
// conexão lenta de verdade subindo uma imagem de alguns MB.
export const SEGUNDOS_EXPIRACAO_UPLOAD = 300;
