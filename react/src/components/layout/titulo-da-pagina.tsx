import { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router';
import { ROTAS, ROTAS_ADMIN, ROTAS_CONTA } from '../../services/router/rotas.constants';
import { definirTituloDaPagina } from './definir-titulo-pagina';

// Título da aba por página (WCAG 2.4.2), tirado da mesma lista de rotas do breadcrumb e do menu (rotas.constants).
// Página com nome próprio (a campanha) troca pelo dela com `definirTituloDaPagina`.
export function TituloDaPagina() {
  const { pathname } = useLocation();
  useEffect(() => {
    const rota = [...ROTAS, ...ROTAS_CONTA, ...ROTAS_ADMIN].find((item) => matchPath(item.caminho, pathname));
    const rotulo = rota?.rotuloMenu ?? rota?.rotuloBreadcrumb ?? null;
    definirTituloDaPagina(rotulo);
  }, [pathname]);
  return null;
}

