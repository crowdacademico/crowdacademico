// Primitivo único de dica de hover do sistema (une o que era `Tooltip`/`.tooltip__texto` e
// `.crud-tabela__acao-dica`, quase idênticos). Dois contratos diferentes usam o MESMO mecanismo visual: dar
// nome a um controle (`Dica`, soltada dentro de qualquer gatilho com a classe `dica`) e o ícone "ⓘ" avulso
// (`Tooltip`, que por dentro é só um gatilho `.dica--info` + `<Dica>`).
//
// A bolha (`Dica`) é SEMPRE `aria-hidden`: `role="tooltip"` sem `aria-describedby` apontando para ele é inerte
// (nenhum leitor de tela faz nada com isso), então a role não volta sem esse par. O nome acessível mora no
// GATILHO (`aria-label` ou texto visível), nunca na bolha: por isso o texto da dica quase sempre É o nome do
// controle ("Encerrar sessão"), não uma descrição adicional dele.
//
// `direita`: abre alinhada pela borda direita do gatilho (gatilho na última coluna de uma tabela).
// `esquerda`: abre a partir do gatilho, para a direita (gatilho perto da borda esquerda, como o rótulo de uma ficha).
// `larga`: limite de largura pela tela (menos a margem da página) em vez dos 16rem: uma frase curta fica numa linha
// só no computador e quebra dentro da tela no celular (a dica do Mural dos apoiadores, 29-11-2026).
// `alerta`: aviso preso a um campo ("Apenas leitura"), no formato do aviso de validação do navegador: balão claro
// embaixo do campo, com seta e ícone de alerta.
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

// `baixo`: abre a dica PARA BAIXO em vez de para cima (padrão); usar quando o ícone fica perto do topo de um
// cartão com `overflow-hidden` (ex.: cabeçalho de grupo), senão a dica nasce cortada pela borda arredondada do
// cartão, que corta qualquer coisa acima do ícone.
//
// `aoClicar`: quando passado, o ícone vira um `<button>` clicável (cursor de ponteiro, não de "?"), o hover
// continua mostrando só `texto` (ex.: "Saiba mais", curto de propósito), e o clique dispara `aoClicar`,
// normalmente para abrir um `ModalDetalhe` com a explicação de verdade (explicação grande demais para caber num
// tooltip), organizada em parágrafos/seções.
// `icone`: as classes do ícone no lugar do "ⓘ" (ex.: 'fa-brands fa-pix'), quando a dica fala de uma coisa que tem
// ícone próprio. O texto pode ter quebra de linha ("\n"), que a bolha respeita.
interface TooltipProps {
  texto: string;
  baixo?: boolean;
  esquerda?: boolean;
  // Abre alinhada pela borda direita do ícone: para o ⓘ perto da borda direita de um cartão que corta o que passa
  // dele (ex.: a chave Pix do cadastro, 21-11-2026).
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
