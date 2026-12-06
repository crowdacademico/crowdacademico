import type { MouseEvent } from 'react';

// Link para a página em que a pessoa já está (o logo na Home, "Sobre o projeto" no Sobre): em vez de não fazer nada,
// sobe ao topo, sem animação para quem pede "reduzir movimento". Usado no cabeçalho e no rodapé.
export function subirSeForAMesmaPagina(evento: MouseEvent, paginaAtual: string, destino: string): void {
  if (paginaAtual !== destino) return;
  evento.preventDefault();
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduzir ? 'auto' : 'smooth' });
}
