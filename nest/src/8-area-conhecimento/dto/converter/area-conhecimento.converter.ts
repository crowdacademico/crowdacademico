import { AreaConhecimentoResponse } from '../response/area-conhecimento.response';

// nome_pai é opcional: vem só nas consultas com o JOIN do pai, não no retorno de INSERT/UPDATE.
interface AreaConhecimentoParaConverter {
  id_area_conhecimento: number;
  codigo_cnpq: string;
  nome: string;
  id_pai: number | null;
  ativo: boolean;
  nome_pai?: string | null;
}

export class AreaConhecimentoConverter {
  static paraResponseDto(
    linha: AreaConhecimentoParaConverter,
  ): AreaConhecimentoResponse {
    return {
      idAreaConhecimento: linha.id_area_conhecimento,
      codigoCnpq: linha.codigo_cnpq,
      nome: linha.nome,
      idPai: linha.id_pai,
      nomePai: linha.nome_pai ?? null,
      ativo: linha.ativo,
    };
  }
}
