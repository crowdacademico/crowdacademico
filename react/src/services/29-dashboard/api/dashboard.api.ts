import { tratarResposta } from '../../constant/api/http.util';
import type { AuthFetch } from '../../3-auth/type/auth.type';
import type {
  DashboardResponseHealth,
  DashboardResponseSeries,
  DashboardResponseSummary,
  FiltroSerieDashboard,
  HealthResponse,
} from '../type/dashboard.type';

// GET /dashboard/resumo traz tudo numa resposta; GET /health é a saúde da infraestrutura.
export const dashboardApi = {
  buscarResumo: (authFetch: AuthFetch): Promise<DashboardResponseSummary> =>
    authFetch('/dashboard/resumo').then(tratarResposta<DashboardResponseSummary>),
  verificarSaude: (authFetch: AuthFetch): Promise<HealthResponse> =>
    authFetch('/health').then(tratarResposta<HealthResponse>),
  // Aba Saúde: confere na hora o provedor de pagamento, o de e-mail e os avisos do provedor (pode levar alguns segundos).
  verificarServicos: (authFetch: AuthFetch): Promise<DashboardResponseHealth> =>
    authFetch('/dashboard/saude').then(tratarResposta<DashboardResponseHealth>),
  // Os gráficos: arrecadação, apoios e cadastros de inicio a fim, por dia ou por mês, e os totais do período anterior.
  buscarSerie: (authFetch: AuthFetch, filtro: FiltroSerieDashboard): Promise<DashboardResponseSeries> =>
    authFetch(`/dashboard/serie?${new URLSearchParams({ ...filtro }).toString()}`).then(tratarResposta<DashboardResponseSeries>),
};
