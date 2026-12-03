import { useEffect, useState } from 'react';
import { Dica } from '../tooltip';

type Tema = 'claro' | 'escuro' | 'sistema';

const CHAVE_LOCALSTORAGE = 'crowdacademico.tema';
const TEMAS: Tema[] = ['claro', 'escuro', 'sistema'];
const CONFIG_TEMA: Record<Tema, { icone: string; rotulo: string }> = {
  claro: { icone: 'fa-sun', rotulo: 'Tema claro' },
  escuro: { icone: 'fa-moon', rotulo: 'Tema escuro' },
  sistema: { icone: 'fa-circle-half-stroke', rotulo: 'Seguindo o tema do sistema' },
};

// Guarda de tipo em vez de `TEMAS.includes(salvo)` direto: `salvo` vem de
// localStorage como `string | null`, e `Array<Tema>.includes` não aceita
// um `string` solto como argumento - comparar campo a campo prova pro
// TypeScript que o retorno é `Tema` sem precisar de `as`.
function ehTema(valor: string | null): valor is Tema {
  return valor === 'claro' || valor === 'escuro' || valor === 'sistema';
}

function lerTemaSalvo(): Tema {
  const salvo = localStorage.getItem(CHAVE_LOCALSTORAGE);
  return ehTema(salvo) ? salvo : 'claro';
}

// Tema: o atributo data-tema-efetivo em <html> troca os tokens de 1-cores.css. "sistema" é resolvido aqui
// (matchMedia) e acompanha o sistema operacional. Ciclo claro, escuro, sistema. Por dispositivo, como a fonte.
export function ControleTema() {
  const [tema, setTema] = useState(lerTemaSalvo);

  useEffect(() => {
    const raiz = document.documentElement;
    const sistemaEscuro = window.matchMedia('(prefers-color-scheme: dark)');
    const aplicar = () => {
      raiz.dataset.temaEfetivo = tema === 'sistema' ? (sistemaEscuro.matches ? 'escuro' : 'claro') : tema;
    };
    raiz.dataset.tema = tema;
    localStorage.setItem(CHAVE_LOCALSTORAGE, tema);
    aplicar();
    if (tema !== 'sistema') {
      return;
    }
    sistemaEscuro.addEventListener('change', aplicar);
    return () => sistemaEscuro.removeEventListener('change', aplicar);
  }, [tema]);

  const proximoTema = () => {
    const indiceAtual = TEMAS.indexOf(tema);
    setTema(TEMAS[(indiceAtual + 1) % TEMAS.length]);
  };

  const { icone, rotulo } = CONFIG_TEMA[tema];

  return (
    <button
      type="button"
      onClick={proximoTema}
      aria-label={rotulo}
      className="dica flex items-center justify-center w-9 h-9 borda-padrao border rounded-lg texto-padrao hover-fundo-sutil transition-colors"
    >
      <i className={'fa-solid ' + icone} aria-hidden="true"></i>
      <Dica texto={rotulo} curta baixo direita />
    </button>
  );
}
