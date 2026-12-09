import type { CampanhaResponse } from '../type/campanha.type';
import { STATUS_VISIVEL_PUBLICAMENTE } from '../constants/status-campanha.constants';

// Regras da campanha na área pública: quanto arrecadou, quantos dias faltam, se aceita apoio, se aparece no catálogo.
export function percentualArrecadado(campanha: Pick<CampanhaResponse, 'metaFinanceira' | 'valorBrutoArrecadado'>) {
  return campanha.metaFinanceira > 0
    ? Math.round((campanha.valorBrutoArrecadado / campanha.metaFinanceira) * 100)
    : null;
}

export function diasRestantes(dataFim: string | null): number | null {
  if (!dataFim) return null;
  const instanteFim = Date.parse(dataFim);
  if (!Number.isFinite(instanteFim)) return null;
  return Math.max(0, Math.ceil((instanteFim - Date.now()) / 86_400_000));
}

// RF-061: dias inteiros até o início (arredonda para cima: começa amanhã às 9h = "1 dia").
export function diasAteInicio(dataInicio: string | null): number | null {
  return diasRestantes(dataInicio);
}

// Duração da captação, do início ao fim. Antes de começar, é ela que faz sentido mostrar, não "dias restantes".
export function duracaoDaCaptacao(dataInicio: string | null, dataFim: string | null): number | null {
  if (!dataInicio || !dataFim) return null;
  const inicio = Date.parse(dataInicio);
  const fim = Date.parse(dataFim);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim)) return null;
  return Math.max(0, Math.ceil((fim - inicio) / 86_400_000));
}

export function campanhaAceitaApoios(campanha: CampanhaResponse): boolean {
  const agora = Date.now();
  const inicio = campanha.dataInicio ? Date.parse(campanha.dataInicio) : null;
  return (
    campanha.status === 'ativo' &&
    (inicio === null || !(inicio > agora)) &&
    (campanha.dataFim === null || Date.parse(campanha.dataFim) > agora)
  );
}

export function campanhaVisivelNoCatalogo(campanha: CampanhaResponse): boolean {
  if (!STATUS_VISIVEL_PUBLICAMENTE.has(campanha.status)) return false;
  if (campanha.status === 'encerrado' || campanha.status === 'nao_atingido') return false;
  if (campanha.status !== 'sucesso' || campanha.dataFim === null) return true;

  const fim = Date.parse(campanha.dataFim);
  return !Number.isFinite(fim) || fim > Date.now();
}
