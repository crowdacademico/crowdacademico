import { useEffect, type RefObject } from 'react';

// Fecha ao clicar fora: mousedown no documento comparado com ref.contains(), sem depender de foco. aberto e
// aoFechar são do chamador (a faceta usa uma chave, não boolean). Deps só [aberto]. comEsc fecha também no Esc.
export function useFecharAoClicarFora(
  ref: RefObject<HTMLElement | null>,
  aberto: boolean,
  aoFechar: () => void,
  comEsc = false,
): void {
  useEffect(() => {
    if (!aberto) return undefined;
    const aoClicarFora = (evento: MouseEvent) => {
      if (ref.current && evento.target instanceof Node && !ref.current.contains(evento.target)) {
        aoFechar();
      }
    };
    const aoApertarEsc = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') aoFechar();
    };
    document.addEventListener('mousedown', aoClicarFora);
    if (comEsc) document.addEventListener('keydown', aoApertarEsc);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('keydown', aoApertarEsc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);
}
