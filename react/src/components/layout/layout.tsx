import type { MouseEvent } from 'react';
import { Outlet } from 'react-router';
import { BarraCarregamento } from './barra-carregamento/barra-carregamento';
import { Breadcrumb } from './breadcrumb';
import { Footer } from './footer';
import { Header } from './header';
import { AvisoEmailNaoConfirmado } from './aviso-email-nao-confirmado';
import { LimiteErro } from './limite-erro';
import { useAlturaTopoFixo, useTopoAoTrocarDePagina } from './use-posicao-da-tela';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';

interface LayoutProps {
  auth: UseAuthReturn;
}

// Primeiro Tab da página: pula cabeçalho e menu até o conteúdo (data-conteudo-principal). Invisível até ter foco.
function PularParaConteudo() {
  const pular = (evento: MouseEvent<HTMLAnchorElement>) => {
    evento.preventDefault();
    const alvos = document.querySelectorAll<HTMLElement>('[data-conteudo-principal]');
    if (alvos.length > 0) {
      alvos[alvos.length - 1].focus();
    }
  };
  return (
    <a
      href="#conteudo"
      onClick={pular}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--camada-pular-para-conteudo) btn btn-primary"
    >
      Pular para o conteúdo
    </a>
  );
}

export function Layout({ auth }: LayoutProps) {
  useTopoAoTrocarDePagina();
  useAlturaTopoFixo();
  return (
    <>
      <PularParaConteudo />
      <BarraCarregamento />
      <Header auth={auth} />
      <AvisoEmailNaoConfirmado auth={auth} />
      <Breadcrumb />
      <main id="conteudo" data-conteudo-principal tabIndex={-1} className="flex flex-col flex-1 outline-none">
        <LimiteErro>
          <Outlet />
        </LimiteErro>
      </main>
      <Footer />
    </>
  );
}
