import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { EstadoVazio } from '../crud/estado-vazio';
import { definirTituloDaPagina } from './definir-titulo-pagina';

// Endereço que não existe, no site ou no painel (a rota "*" do App.tsx): o aviso no lugar de uma tela em branco.
export function PaginaNaoEncontrada() {
  const { pathname } = useLocation();
  useEffect(() => definirTituloDaPagina('Página não encontrada'), [pathname]);

  return (
    <section className="largura-site w-full py-10 space-y-4">
      <h1 className="sr-only">Página não encontrada</h1>
      <EstadoVazio
        icone="fa-compass"
        titulo="Não encontramos esta página."
        texto="O endereço pode ter sido digitado errado, ou a página não existe mais."
      />
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-primary">
          Ir para o início
        </Link>
        <Link to="/explorar" className="btn btn-secondary">
          Explorar projetos
        </Link>
      </div>
    </section>
  );
}
