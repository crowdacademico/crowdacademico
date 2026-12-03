import { API_BASE_URL } from '../constants/api.constants';
import { tratarResposta } from './http.util';
import { paraQueryString } from './query-string.util';
import { desembrulharPaginado, type ResultadoPaginado } from '../type/paginacao.type';
import type { AuthFetch } from '../../3-auth/type/auth.type';

// As 6 chamadas de um catálogo simples. listar desembrulha a página; listarPublico usa fetch cru, só para
// catálogo que a RLS libera a qualquer um.
export function criarApiCatalogo<Resposta, Criar, Atualizar, Filtro extends object>(caminho: string, rotuloPlural: string) {
  return {
    listar: (authFetch: AuthFetch, filtro?: Filtro): Promise<Resposta[]> =>
      authFetch(`${caminho}${paraQueryString(filtro)}`)
        .then(tratarResposta<ResultadoPaginado<Resposta>>)
        .then(desembrulharPaginado(rotuloPlural)),
    listarPublico: (filtro?: Filtro): Promise<Resposta[]> =>
      fetch(`${API_BASE_URL}${caminho}${paraQueryString(filtro)}`)
        .then(tratarResposta<ResultadoPaginado<Resposta>>)
        .then(desembrulharPaginado(rotuloPlural)),

    // Sem uso nas telas hoje; mantido para o CRUD ficar completo.
    buscar: (authFetch: AuthFetch, id: number | string): Promise<Resposta> =>
      authFetch(`${caminho}/${id}`).then(tratarResposta<Resposta>),
    criar: (authFetch: AuthFetch, dados: Criar): Promise<Resposta> =>
      authFetch(caminho, { method: 'POST', body: JSON.stringify(dados) }).then(tratarResposta<Resposta>),
    atualizar: (authFetch: AuthFetch, id: number | string, dados: Atualizar): Promise<Resposta> =>
      authFetch(`${caminho}/${id}`, { method: 'PATCH', body: JSON.stringify(dados) }).then(tratarResposta<Resposta>),
    remover: (authFetch: AuthFetch, id: number | string): Promise<void> =>
      authFetch(`${caminho}/${id}`, { method: 'DELETE' }).then(tratarResposta<void>),
  };
}
