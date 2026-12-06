import { Campo } from '../../components/input/campo';
import { Tooltip } from '../../components/layout/tooltip';
import { EXPLICACAO_MODELO_CAMPANHA, ROTULO_MODELO_CAMPANHA } from '../../services/12-campanha/constants/status-campanha.constants';
import type { ModeloCampanha } from '../../services/12-campanha/type/campanha.type';

// "Modelo de financiamento" (Tudo ou nada / Flexível), com a explicação no ⓘ: o mesmo campo no Criar e no Alterar.
export function CampoModeloCampanha({ valor, aoMudar }: { valor: ModeloCampanha; aoMudar: (modelo: ModeloCampanha) => void }) {
  return (
    <Campo
      rotulo={
        <>
          Modelo de financiamento <Tooltip texto={EXPLICACAO_MODELO_CAMPANHA} />
        </>
      }
      className="sm:col-span-2"
      obrigatorio
    >
      {({ atributos }) => (
        <select
          {...atributos}
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value as ModeloCampanha)}
          className="input-padrao"
        >
          {(Object.keys(ROTULO_MODELO_CAMPANHA) as ModeloCampanha[]).map((modelo) => (
            <option key={modelo} value={modelo}>
              {ROTULO_MODELO_CAMPANHA[modelo]}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}
