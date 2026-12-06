import { Campo } from '../../components/input/campo';

export interface CampanhaParaEscolher {
  idCampanha: number;
  titulo: string;
}

// "Campanha" no Criar pelo Estúdio (atualização e recompensa): a campanha é escolhida dentro do modal. Sem campanha
// na lista, o campo não aparece.
export function CampoEscolhaCampanha({
  campanhas,
  valor,
  aoMudar,
}: {
  campanhas: CampanhaParaEscolher[];
  valor: number;
  aoMudar: (idCampanha: number) => void;
}) {
  if (campanhas.length === 0) return null;
  return (
    <Campo obrigatorio rotulo="Campanha" className="sm:col-span-2">
      {({ atributos }) => (
        <select
          {...atributos}
          value={valor}
          onChange={(evento) => aoMudar(Number(evento.target.value))}
          className="input-padrao"
        >
          {campanhas.map((campanha) => (
            <option key={campanha.idCampanha} value={campanha.idCampanha}>
              {campanha.titulo}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}
