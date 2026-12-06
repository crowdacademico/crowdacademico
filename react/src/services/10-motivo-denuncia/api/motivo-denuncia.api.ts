import { criarApiCatalogo } from '../../constant/api/api-catalogo';
import type {
  MotivoDenunciaRequestCreate,
  MotivoDenunciaRequestUpdate,
  MotivoDenunciaResponse,
  TipoMotivoDenuncia,
} from '../type/motivo-denuncia.type';

// Listar é público (pol_motivo_select, DOCUMENTACAO_BD.md [04-C-3]); escrever exige motivo_denuncia_gerenciar
// (403 vindo da RLS). remover() dá 409 se o motivo já foi usado.
interface FiltroMotivoDenuncia {
  ativo?: boolean;
  tipo?: TipoMotivoDenuncia;
}

export const motivoDenunciaApi = criarApiCatalogo<
  MotivoDenunciaResponse,
  MotivoDenunciaRequestCreate,
  MotivoDenunciaRequestUpdate,
  FiltroMotivoDenuncia
>('/motivo-denuncia', 'motivos de denúncia');
