// Rodapé de paginação controlado: quem chama guarda o estado (URL na GenericTable, useState no Registro de
// Chamadas). Compõe NavegacaoPagina; o seletor de tamanho entra como children.
import { NavegacaoPagina } from './navegacao-pagina';
import { TAMANHOS_PAGINA, type TamanhoPagina } from './tamanhos-pagina.constants';

interface RodapePaginacaoProps {
  total: number;
  paginaAtual: number;
  totalPaginas: number;
  tamanhoPagina: TamanhoPagina;
  aoMudarPagina: (pagina: number) => void;
  aoMudarTamanho: (tamanho: TamanhoPagina) => void;
  className?: string;
}

export function RodapePaginacao({
  total,
  paginaAtual,
  totalPaginas,
  tamanhoPagina,
  aoMudarPagina,
  aoMudarTamanho,
  className,
}: RodapePaginacaoProps) {
  // Só aparece com mais registros que o menor tamanho de página - com
  // tudo cabendo numa página só, o rodapé é ruído puro.
  if (total <= TAMANHOS_PAGINA[0]) {
    return null;
  }

  return (
    <NavegacaoPagina
      total={total}
      paginaAtual={paginaAtual}
      totalPaginas={totalPaginas}
      aoMudarPagina={aoMudarPagina}
      className={className}
    >
      <label className="legenda enfase flex items-center gap-2 texto-padrao">
        Mostrar
        <select
          value={tamanhoPagina}
          onChange={(evento) => {
            const valor = evento.target.value;
            aoMudarTamanho(valor === 'todos' ? 'todos' : Number(valor));
          }}
          className="legenda border borda-padrao rounded-md fundo-sutil py-1 px-2 outline-none foco-marca texto-herdado"
        >
          {TAMANHOS_PAGINA.map((tamanho) => (
            <option key={tamanho} value={tamanho}>
              {tamanho === 'todos' ? 'Todos' : tamanho}
            </option>
          ))}
        </select>
      </label>
    </NavegacaoPagina>
  );
}
