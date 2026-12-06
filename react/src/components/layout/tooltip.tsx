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
}

export function Tooltip({ texto, baixo = false, esquerda = false, direita = false, aoClicar, icone = 'fa-solid fa-circle-info' }: TooltipProps) {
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
    >
      <i className={icone} aria-hidden="true"></i>
      <Dica texto={texto} baixo={baixo} esquerda={esquerda} direita={direita} />
    </Elemento>
  );
}
