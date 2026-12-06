import { useRef } from 'react';
import { NavLink } from 'react-router';
import { abrirBuscaGlobal } from '../cabecalho/busca-global-evento';
import { Dica, Tooltip } from '../tooltip';
import { gruposMenuDaConta } from './admin-menu.constants';
import { useFocoPreso } from '../../../services/constant/hook/use-foco-preso';

// Coluna fixa a partir do breakpoint painel: (--breakpoint-painel); abaixo, gaveta. O @media de 6-admin-shell.css
// repete o mesmo número: mude os dois juntos. relative, não static, para a sidebar pintar por cima da faixa do
// botão Menu sem z-index. Itens são NavLink.
interface AdminSidebarProps {
  aberto: boolean;
  // As permissões da conta: o menu mostra só as telas que ela consegue usar.
  permissoes: readonly string[];
  aoFechar: () => void;
}

export function AdminSidebar({ aberto, aoFechar, permissoes }: AdminSidebarProps) {
  // Aberta como gaveta (só existe abaixo de 1377px, pelo botão "Menu"): é uma janela por cima da página,
  // anunciada como diálogo, com o foco preso nela e Esc para fechar. Fechada nessa largura, fica invisível
  // (`invisible`), senão os links fora da tela continuariam recebendo o Tab.
  const gavetaRef = useRef<HTMLElement>(null);
  useFocoPreso(gavetaRef, aberto, aoFechar);

  return (
    <>
      {/* Fundo escuro atrás da gaveta - só existe abrindo (clique fora) e só no mobile. */}
      {aberto && (
        <div
          className="fixed inset-0 fundo-escurecido z-30 painel:hidden"
          onClick={aoFechar}
          aria-hidden="true"
        />
      )}

      <aside
        ref={gavetaRef}
        role={aberto ? 'dialog' : undefined}
        aria-modal={aberto ? true : undefined}
        aria-label={aberto ? 'Menu do painel' : undefined}
        tabIndex={aberto ? -1 : undefined}
        className={
          'admin-sidebar fixed top-16 bottom-0 left-0 z-40 w-(--largura-sidebar) overflow-y-auto overscroll-contain ' +
          'transition-transform duration-200 painel:sticky painel:top-(--altura-topo-fixo) painel:bottom-auto painel:z-auto ' +
          'painel:self-start painel:h-(--altura-menu-lateral) ' +
          'painel:w-auto painel:translate-x-0 ' +
          (aberto ? 'translate-x-0 outline-none' : '-translate-x-full max-painel:invisible')
        }
      >
        <div className="admin-sidebar__titulo">Painel Administrativo</div>
        <div className="admin-sidebar__subtitulo">CrowdAcadêmico</div>

        {/* Busca global: Ctrl+K abre de qualquer lugar, mas um atalho sozinho não é descobrível; este botão
            é a pista visível de que ele existe (ver components/layout/cabecalho/busca-global.tsx). */}
        <button
          type="button"
          onClick={abrirBuscaGlobal}
          className="paragrafo w-full flex items-center justify-between gap-2 px-3 py-2 my-3 rounded-md border borda-forte fundo-sutil texto-fraco hover-fundo-sutil transition-colors"
        >
          <span className="flex items-center gap-2">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Buscar
          </span>
          <kbd className="legenda enfase texto-herdado border borda-forte rounded px-1.5 py-0.5 fundo-cartao">
            Ctrl K
          </kbd>
        </button>

        <hr className="admin-sidebar__separador" />

        {gruposMenuDaConta(permissoes).map((grupo) => (
          <div key={grupo.titulo ?? 'sem-titulo'}>
            {/* Dashboard é um grupo sem título (item solo, não uma seção de cadastro): só ganha a linha
                divisória embaixo (divisorApos), não o rótulo maiúsculo de grupo. */}
            {grupo.titulo && (
              <div className="admin-sidebar__grupo-titulo">
                <span>{grupo.titulo}</span>
                {/* `dica` (grupo "CAMPO DE TESTES"): Tooltip no lugar do ícone normal de item, só quando o
                    grupo define uma explicação (os outros grupos não têm). */}
                {grupo.dica && <Tooltip texto={grupo.dica} />}
              </div>
            )}
            {grupo.itens.map((item) =>
              item.desabilitado ? (
                // aria-disabled, não disabled: o item continua alcançável pelo Tab, e a dica aparece também no teclado.
                <button
                  key={item.rotulo}
                  type="button"
                  aria-disabled="true"
                  className="dica admin-sidebar__item admin-sidebar__item--desabilitado"
                >
                  <span>{item.rotulo}</span>
                  <Dica texto="Ainda não implementado" curta />
                </button>
              ) : (
                <NavLink
                  key={item.caminho}
                  to={item.caminho}
                  onClick={aoFechar}
                  className={({ isActive }) =>
                    'admin-sidebar__item' + (isActive ? ' admin-sidebar__item--ativo' : '')
                  }
                >
                  <span>{item.rotulo}</span>
                  {/* Mesmos ícones da busca global, à direita (não à esquerda como lá): o item já usa
                      justify-content: space-between (6-admin-shell.css), então o ícone cai sozinho na borda
                      direita de cada botão, alinhado verticalmente com os outros (mesma largura de coluna).
                      Cor vem de herdar o `color` do item (cinza no normal, escuro no ativo), sem classe
                      própria. */}
                  {item.icone && <i className={'fa-solid ' + item.icone} aria-hidden="true"></i>}
                </NavLink>
              ),
            )}
            {grupo.divisorApos && <hr className="admin-sidebar__separador" />}
          </div>
        ))}
      </aside>
    </>
  );
}
