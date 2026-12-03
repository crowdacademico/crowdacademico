import { useState } from 'react';

// Botão sempre clicável e erro por campo depois da primeira tentativa (tentarEnviar), que some quando a pessoa
// corrige; o foco vai ao primeiro com erro. validar devolve só os campos com problema.
export function useErrosFormulario<Campo extends string>(validar: () => Partial<Record<Campo, string | false>>) {
  const [tentou, setTentou] = useState(false);
  const erros = validar();
  const temErro = Object.values(erros).some(Boolean);

  const erroDe = (campo: Campo): string | undefined => (tentou ? erros[campo] || undefined : undefined);

  const tentarEnviar = (): boolean => {
    setTentou(true);
    if (temErro) {
      // Depois do render que pinta os erros: o primeiro campo marcado dentro do modal aberto (ou da página).
      requestAnimationFrame(() => {
        const dialogos = document.querySelectorAll('[role="dialog"]');
        const escopo = dialogos.length > 0 ? dialogos[dialogos.length - 1] : document;
        escopo.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
    }
    return !temErro;
  };

  return { erroDe, tentarEnviar, temErro, tentou, limpar: () => setTentou(false) };
}
