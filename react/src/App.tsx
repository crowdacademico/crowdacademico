import { Navigate, Route, Routes, useLocation } from 'react-router';
import { Layout } from './components/layout/layout';
import { useAuth } from './services/3-auth/hook/use-auth';
import { podeVerRota, primeiraTelaDoPainel, ROTAS, ROTAS_ADMIN, ROTAS_CONTA } from './services/router/rotas.constants';
import { PaginaNaoEncontrada } from './components/layout/pagina-nao-encontrada';
import { SemAcesso } from './components/layout/painel-admin/sem-acesso';
import { AdminLayout } from './components/layout/painel-admin/admin-layout';
import { campoTestes } from './services/router/campo-testes-opcional';
import { LayoutPublico } from './components/layout/layout-publico';
import { TituloDaPagina } from './components/layout/titulo-da-pagina';
import type { ReactNode } from 'react';

// useAuth() uma vez só: layouts e páginas recebem o mesmo auth por prop. As rotas vêm de
// services/router/rotas.constants (também do breadcrumb e do menu).
function App() {
  const auth = useAuth();

  const rotas = (
    <>
    <TituloDaPagina />
    <Routes>
      <Route element={<LayoutPublico auth={auth} />}>
        {ROTAS.map(({ caminho, elemento: Elemento }) => (
          <Route key={caminho} path={caminho} element={<Elemento auth={auth} />} />
        ))}
        {/* Minha Conta (área do usuário, fora do painel) no MESMO layout público, para o cabeçalho não trocar ao entrar
            nela. Exige login. */}
        {ROTAS_CONTA.map(({ caminho, elemento: Elemento }) => (
          <Route
            key={caminho}
            path={caminho}
            element={(
              <ExigirLogin auth={auth}>
                <Elemento auth={auth} />
              </ExigirLogin>
            )}
          />
        ))}
        <Route path="*" element={<PaginaNaoEncontrada />} />
      </Route>

      <Route element={<Layout auth={auth} />}>
        <Route path="/admin/minhas-campanhas" element={<Navigate to="/estudio-pesquisador" replace />} />
        <Route path="/minhas-campanhas" element={<Navigate to="/estudio-pesquisador" replace />} />
        <Route path="/apoiar" element={<RedirecionarMantendoBusca para="/checkout" />} />
        <Route path="/admin/minha-conta" element={<Navigate to="/minha-conta/perfil" replace />} />
        <Route path="/admin/minha-conta/:aba" element={<Navigate to="/minha-conta/perfil" replace />} />
        <Route path="/admin" element={<AdminLayout auth={auth} />}>
          {/* /admin sozinho: a primeira tela que a conta pode usar (o Dashboard, para quem tem). O AdminLayout só
              chega aqui com a sessão carregada, então as permissões já são as certas. */}
          <Route index element={<Navigate to={primeiraTelaDoPainel(auth.permissoes)} replace />} />
          {/* Endereços antigos (as telas ganharam o nome que aparece no menu): link salvo continua funcionando. */}
          <Route path="configuracoes" element={<Navigate to="/admin/parametros-sistema" replace />} />
          <Route path="encerramentos" element={<Navigate to="/admin/pedidos-encerramento" replace />} />

          {/* Tela que as permissões da conta não liberam (Rota.permissoes): o aviso no lugar da tela vazia. */}
          {ROTAS_ADMIN.map((rota) => {
            const { caminhoRelativo, elemento: Elemento } = rota;
            return (
              <Route
                key={caminhoRelativo}
                path={caminhoRelativo}
                element={podeVerRota(rota, auth.permissoes) ? <Elemento auth={auth} /> : <SemAcesso permissoes={auth.permissoes} />}
              />
            );
          })}
          <Route path="*" element={<PaginaNaoEncontrada />} />
        </Route>
      </Route>
    </Routes>
    </>
  );

  // Provider do Campo de Testes: só em desenvolvimento e só se a pasta existir (campo-testes-opcional.ts).
  const ProviderCampoTestes = campoTestes?.CampoTestesProvider;
  return ProviderCampoTestes ? <ProviderCampoTestes>{rotas}</ProviderCampoTestes> : rotas;
}

// Endereço antigo que leva parâmetro (`/apoiar?idCampanha=3`): sem repassar o `search`, o checkout abriria sem
// saber qual campanha apoiar.
function RedirecionarMantendoBusca({ para }: { para: string }) {
  const { search } = useLocation();
  return <Navigate to={{ pathname: para, search }} replace />;
}

function ExigirLogin({
  auth,
  children,
}: {
  auth: ReturnType<typeof useAuth>;
  children: ReactNode;
}) {
  // O endereço pedido vai junto: o link de um e-mail (ex.: /minha-conta/financeiro) volta para lá depois do login,
  // como no painel (AdminLayout).
  const local = useLocation();
  if (auth.carregando) return null;
  if (!auth.usuario) return <Navigate to="/login" replace state={{ voltarPara: local.pathname + local.search }} />;
  return children;
}

export default App;
