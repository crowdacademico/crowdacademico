// A pílula da coluna Situação como botão que abre os detalhes (o desfecho de uma denúncia, o motivo de uma exclusão),
// sem mais uma ação na linha. `dica`: o que o clique mostra (vai também no nome acessível).
interface BadgeClicavelProps {
  classe: string;
  rotulo: string;
  dica: string;
  aoClicar: () => void;
}

export function BadgeClicavel({ classe, rotulo, dica, aoClicar }: BadgeClicavelProps) {
  return (
    <button
      type="button"
      className={`badge ${classe} badge--clicavel foco-marca`}
      onClick={aoClicar}
      aria-label={`${rotulo}: ${dica}`}
    >
      {rotulo}
      <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
    </button>
  );
}
