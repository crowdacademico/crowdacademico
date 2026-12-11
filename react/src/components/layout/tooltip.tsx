import { useState } from 'react';
import { createPortal } from 'react-dom';

// Dica de hover única do sistema: Dica dá nome a um controle; Tooltip é o ⓘ avulso. A bolha é aria-hidden; o
// nome acessível fica no gatilho. direita, esquerda e larga ajustam a posição; alerta é o aviso preso a um campo.
interface DicaProps {
  texto: string;
  baixo?: boolean;
  curta?: boolean;
  larga?: boolean;
  direita?: boolean;
  esquerda?: boolean;
  alerta?: boolean;
}

export function Dica({ texto, baixo, curta, larga, direita, esquerda, alerta }: DicaProps) {
  const classe =
    'dica__bolha' +
    (baixo ? ' dica__bolha--baixo' : '') +
    (curta ? ' dica__bolha--curta' : '') +
    (larga ? ' dica__bolha--larga' : '') +
    (direita ? ' dica__bolha--direita' : '') +
    (esquerda ? ' dica__bolha--esquerda' : '') +
    (alerta ? ' dica__bolha--baixo dica__bolha--alerta' : '');
  return (
    <span className={classe} aria-hidden="true">
      {alerta && (
        <span className="dica__bolha-icone">
          <i className="fa-solid fa-exclamation"></i>
        </span>
      )}
      {texto}
    </span>
  );
}

// A dica solta fica acima do ⓘ, terminando na borda direita dele, sem passar da borda esquerda da tela (256 px é a
// largura máxima da bolha, mais uma folga), como a dos botões da tabela (acao-linha.tsx).
function posicaoDicaSolta(elemento: HTMLElement): { topo: number; direita: number } {
  const caixa = elemento.getBoundingClientRect();
  return { topo: caixa.top - 8, direita: Math.max(caixa.right, 256 + 8) };
}

// baixo: abre para baixo, perto do topo de um cartão com overflow-hidden. aoClicar: o ⓘ vira botão (para abrir
// um ModalDetalhe). icone troca o ⓘ; o texto aceita "\n".
interface TooltipProps {
  texto: string;
  baixo?: boolean;
  esquerda?: boolean;
  // Abre alinhada pela borda direita do ícone: para o ⓘ perto da borda direita de um cartão que corta o que passa
  // dele (ex.: a chave Pix do cadastro).
  direita?: boolean;
  aoClicar?: () => void;
  icone?: string;
  // Desenhada no <body>, fixa na tela, acima do ⓘ (como a dica dos botões da tabela): para o ⓘ dentro de uma caixa
  // baixa que corta o que passa dela por cima e por baixo (ex.: os números do Dashboard).
  solta?: boolean;
}

export function Tooltip({ texto, baixo = false, esquerda = false, direita = false, aoClicar, icone = 'fa-solid fa-circle-info', solta = false }: TooltipProps) {
  const [posicao, setPosicao] = useState<{ topo: number; direita: number } | null>(null);
  const classe = 'dica dica--info' + (aoClicar ? ' dica--clicavel' : '');
  const Elemento = aoClicar ? 'button' : 'span';

  return (
    <Elemento
      type={aoClicar ? 'button' : undefined}
      className={classe}
      tabIndex={aoClicar ? undefined : 0}
      role={aoClicar ? undefined : 'note'}
      onClick={aoClicar}
      aria-label={texto}
      onMouseEnter={solta ? (evento) => setPosicao(posicaoDicaSolta(evento.currentTarget)) : undefined}
      onFocus={solta ? (evento) => setPosicao(posicaoDicaSolta(evento.currentTarget)) : undefined}
      onMouseLeave={solta ? () => setPosicao(null) : undefined}
      onBlur={solta ? () => setPosicao(null) : undefined}
    >
      <i className={icone} aria-hidden="true"></i>
      {solta ? (
        posicao &&
        createPortal(
          <span className="dica__bolha dica__bolha--solta" aria-hidden="true" style={{ top: posicao.topo, left: posicao.direita }}>
            {texto}
          </span>,
          document.body,
        )
      ) : (
        <Dica texto={texto} baixo={baixo} esquerda={esquerda} direita={direita} />
      )}
    </Elemento>
  );
}
