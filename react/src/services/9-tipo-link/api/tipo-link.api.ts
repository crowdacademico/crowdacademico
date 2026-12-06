import { criarApiCatalogo } from '../../constant/api/api-catalogo';
import type {
  EscopoTipoLink,
  TipoLinkRequestCreate,
  TipoLinkRequestUpdate,
  TipoLinkResponse,
} from '../type/tipo-link.type';

// Listar é público (DOCUMENTACAO_BD.md [04-C-2]); escrever exige tipolink_gerenciar. remover() dá 409 com o
// tipo em uso. escopo filtra pelo permite_* correspondente.
interface FiltroTipoLink {
  ativo?: boolean;
  escopo?: EscopoTipoLink;
}

export const tipoLinkApi = criarApiCatalogo<TipoLinkResponse, TipoLinkRequestCreate, TipoLinkRequestUpdate, FiltroTipoLink>(
  '/tipo-link',
  'tipos de link',
);
