import type { CampanhaResponse, ModeloCampanha } from '../type/campanha.type';
import { dataLocal } from './prazo-campanha.util';

// O formulário dos dados da campanha, igual no Criar (passo a passo) e no Alterar: tudo em texto, como o campo guarda;
// cada modal converte para o corpo da requisição na hora de gravar.
export interface FormCampanha {
  titulo: string;
  idAreaConhecimento: string;
  modelo: ModeloCampanha;
  metaFinanceira: string;
  descricao: string;
  dataInicio: string;
  dataFim: string;
  videoApresentacaoUrl: string;
  idImagemCapa: number | null;
  imagemCapaUrl: string | null;
  capaNoBanner: boolean;
}

export const FORM_CAMPANHA_VAZIO: FormCampanha = {
  titulo: '',
  idAreaConhecimento: '',
  modelo: 'all-or-nothing',
  metaFinanceira: '',
  descricao: '',
  dataInicio: '',
  dataFim: '',
  videoApresentacaoUrl: '',
  idImagemCapa: null,
  imagemCapaUrl: null,
  capaNoBanner: true,
};

// A campanha gravada como formulário (continuar um rascunho, abrir o Alterar). As datas viram o dia local.
export function formDaCampanha(campanha: CampanhaResponse): FormCampanha {
  return {
    titulo: campanha.titulo,
    idAreaConhecimento: String(campanha.idAreaConhecimento),
    modelo: campanha.modelo,
    metaFinanceira: String(campanha.metaFinanceira),
    descricao: campanha.descricao ?? '',
    dataInicio: campanha.dataInicio ? dataLocal(campanha.dataInicio) : '',
    dataFim: campanha.dataFim ? dataLocal(campanha.dataFim) : '',
    videoApresentacaoUrl: campanha.videoApresentacaoUrl ?? '',
    idImagemCapa: campanha.idImagemCapa,
    imagemCapaUrl: campanha.imagemCapaUrl,
    capaNoBanner: campanha.capaNoBanner,
  };
}
