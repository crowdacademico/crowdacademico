import { criarApiCatalogo } from '../../constant/api/api-catalogo';
import type {
  AreaConhecimentoRequestCreate,
  AreaConhecimentoRequestUpdate,
  AreaConhecimentoResponse,
} from '../type/area-conhecimento.type';

// Listar é público (DOCUMENTACAO_BD.md [04-C-2]); escrever exige area_conhecimento_gerenciar (403 da RLS).
// remover() dá 409 com a área em uso. Filtro: raiz para as grandes áreas, idPai para as filhas.
interface FiltroAreaConhecimento {
  raiz?: boolean;
  idPai?: number;
  ativo?: boolean;
}

export const areaConhecimentoApi = criarApiCatalogo<
  AreaConhecimentoResponse,
  AreaConhecimentoRequestCreate,
  AreaConhecimentoRequestUpdate,
  FiltroAreaConhecimento
>('/area-conhecimento', 'áreas do conhecimento');
