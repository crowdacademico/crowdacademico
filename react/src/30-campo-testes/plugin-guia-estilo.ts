import type { Rota } from '../services/router/rotas.constants';
import { GuiaEstilo } from './paginas/guia-estilo/1-guia-estilo';

// Só o Guia de Estilo no site publicado, com VITE_MOSTRAR_GUIA_ESTILO=true (o resto do Campo de Testes nunca vai
// para o build). Fica em Configurações, para quem gerencia os Parâmetros do Sistema.
export const ROTA_GUIA_ESTILO: Rota = {
  caminho: '/admin/guia-estilo',
  permissoes: ['configuracao_gerenciar'],
  caminhoRelativo: 'guia-estilo',
  elemento: GuiaEstilo,
  rotuloMenu: 'Guia de Estilo',
  rotuloBreadcrumb: 'Guia de Estilo',
  grupoMenu: 'CONFIGURACOES',
  icone: 'fa-palette',
};
