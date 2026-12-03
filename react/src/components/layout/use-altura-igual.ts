import { useLayoutEffect, useRef } from 'react';

// Iguala a altura dos títulos (seletor) entre cartões de linhas diferentes da grade, o que o subgrid não faz.
// Recalcula com a largura, o A+/A- e as fontes; abaixo de aPartirDe, não iguala.
export function useAlturaIgual<T extends HTMLElement>(seletor: string, aPartirDe = 640) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const caixa = ref.current;
    if (!caixa) return;
    let larguraMedida = -1;

    const igualar = () => {
      const elementos = [...caixa.querySelectorAll<HTMLElement>(seletor)];
      elementos.forEach((elemento) => (elemento.style.minHeight = ''));
      if (window.innerWidth < aPartirDe) return;
      const maior = Math.max(0, ...elementos.map((elemento) => elemento.getBoundingClientRect().height));
      elementos.forEach((elemento) => (elemento.style.minHeight = `${Math.ceil(maior)}px`));
    };

    // Só a largura importa: igualar muda a altura do bloco, e reagir a isso entraria num laço.
    const observador = new ResizeObserver(([entrada]) => {
      const largura = Math.round(entrada.contentRect.width);
      if (largura === larguraMedida) return;
      larguraMedida = largura;
      igualar();
    });
    observador.observe(caixa);
    // O A+/A- (controle-fonte.tsx) muda --escala-fonte no <html>, sem mudar a largura: também reiguala.
    const fonte = new MutationObserver(igualar);
    fonte.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    void document.fonts.ready.then(igualar);
    return () => {
      observador.disconnect();
      fonte.disconnect();
    };
  }, [seletor, aPartirDe]);

  return ref;
}
