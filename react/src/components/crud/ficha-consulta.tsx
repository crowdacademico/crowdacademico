// Ficha de leitura (Consultar, partes de leitura do Alterar, Minha Conta): par rótulo/valor, não campo
// desabilitado, que promete uma edição que não existe.
import { Fragment, type ReactNode } from 'react';
import { Tooltip } from '../layout/tooltip';

// Seção com título pequeno e grade de 2 colunas (1 no celular). colunas: 1 para coluna estreita (o sm: olha a
// tela, não o container), 3 para campos curtos. nivel: h3 em modal, h2 em página. centralizada: uma linha de
// números (.ficha-centralizada). destaque: título no tamanho de .subtitulo.
interface SecaoFichaProps {
  titulo: string;
  children?: ReactNode;
  colunas?: 1 | 2 | 3;
  nivel?: 2 | 3;
  destaque?: boolean;
  centralizada?: boolean;
}

export function SecaoFicha({ titulo, children, colunas = 2, nivel = 3, destaque = false, centralizada = false }: SecaoFichaProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  return (
    <div>
      <Titulo className={(destaque ? 'subtitulo' : 'titulo-bloco') + ' titulo-bloco--linha'}>{titulo}</Titulo>
      <div
        className={
          'grid gap-x-6 gap-y-4 ' +
          (centralizada
            ? 'ficha-centralizada'
            : colunas === 1
              ? 'grid-cols-1'
              : colunas === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2')
        }
      >
        {children}
      </div>
    </div>
  );
}

// Valor vazio vira "-". largura="cheia" ocupa as 2 colunas; acao fica ao lado do valor; children, abaixo dele;
// dica, na ⓘ depois do rótulo.
interface CampoFichaProps {
  rotulo: string;
  valor?: ReactNode;
  largura?: 'cheia';
  acao?: ReactNode;
  dica?: string;
  children?: ReactNode;
}

export function CampoFicha({ rotulo, valor, largura, acao, dica, children }: CampoFichaProps) {
  const temValor = valor !== null && valor !== undefined && valor !== '';

  return (
    <div className={'campo-ficha' + (largura === 'cheia' ? ' sm:col-span-2' : '')}>
      <div className="rotulo-leitura mb-1">
        {rotulo}
        {dica && <Tooltip texto={dica} esquerda />}
      </div>
      <div className="campo-ficha__valor">
        {/* break-words + min-w-0: min-w-0 é o que permite o span ENCOLHER dentro do flex (sem isso,
            break-words sozinho não basta: flex item por padrão não aceita ficar menor que o próprio conteúdo
            e empurraria `acao` para fora). */}
        <span
          className={
            'paragrafo min-w-0 break-words texto-herdado ' +
            (temValor ? 'texto-forte' : 'texto-fraco opacity-50')
          }
        >
          {temValor ? valor : '-'}
        </span>
        {acao}
      </div>
      {children}
    </div>
  );
}

// Duas seções lado a lado numa grade só, para as linhas alinharem. A partir de 1024 px, 2/3 e 1/3; abaixo, a
// esquerda inteira e depois a direita (.ficha-lado-a-lado). Sem grid-cols do Tailwind, que venceria o CSS.
interface LinhaLadoALado {
  esquerda: ReactNode[];
  direita: ReactNode[];
}

interface FichaLadoALadoProps {
  tituloEsquerda: string;
  tituloDireita: string;
  linhas: LinhaLadoALado[];
}

function CelulasDoLado({ campos, lado }: { campos: ReactNode[]; lado: 'esquerda' | 'direita' }) {
  const classe = 'ficha-lado-a-lado__' + lado;
  if (campos.length <= 1) {
    return <div className={classe + ' sm:col-span-2'}>{campos[0]}</div>;
  }
  return (
    <>
      {campos.map((campo, indice) => (
        <div key={indice} className={classe}>
          {campo}
        </div>
      ))}
    </>
  );
}

export function FichaLadoALado({ tituloEsquerda, tituloDireita, linhas }: FichaLadoALadoProps) {
  return (
    <div className="ficha-lado-a-lado grid gap-x-6 gap-y-4">
      <h3 className="titulo-bloco titulo-bloco--linha mb-0 sm:col-span-2 ficha-lado-a-lado__esquerda">{tituloEsquerda}</h3>
      <h3 className="titulo-bloco titulo-bloco--linha mb-0 sm:col-span-2 ficha-lado-a-lado__direita max-lg:mt-2">{tituloDireita}</h3>
      {linhas.map((linha, indice) => (
        <Fragment key={indice}>
          <CelulasDoLado campos={linha.esquerda} lado="esquerda" />
          <CelulasDoLado campos={linha.direita} lado="direita" />
        </Fragment>
      ))}
    </div>
  );
}
