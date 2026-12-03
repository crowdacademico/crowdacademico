import { Tooltip } from '../../components/layout/tooltip';
import { useState } from 'react';
import { Campo } from '../../components/input/campo';
import { ORDEM_TIPO_CHAVE_PIX, ROTULO_TIPO_CHAVE_PIX } from '../../services/24-conta-recebimento/constants/conta-recebimento.constants';
import { ENTRADA_CHAVE_PIX, erroChavePix, mascararChavePix } from '../../services/24-conta-recebimento/util/chave-pix.util';
import type { TipoChavePix } from '../../services/constant/type/enums-do-banco.gerado';

interface CamposChavePixProps {
  tipoChave: TipoChavePix;
  aoAlterarTipo: (tipo: TipoChavePix) => void;
  chave: string;
  aoAlterarChave: (chave: string) => void;
  // No Cadastro e no "Quero ser pesquisador" a chave é opcional (dá para cadastrar depois em Minha Conta > Financeiro).
  opcional?: boolean;
}

// Tipo e chave Pix, iguais em todo lugar que pede a chave; ela precisa estar no CPF do pesquisador (conferido no
// DICT ao salvar). Máscara pelo tipo; trocar o tipo apaga a chave; o erro aparece ao sair do campo.
export function CamposChavePix({ tipoChave, aoAlterarTipo, chave, aoAlterarChave, opcional = false }: CamposChavePixProps) {
  const [saiuDoCampo, setSaiuDoCampo] = useState(false);
  const entrada = ENTRADA_CHAVE_PIX[tipoChave];
  const erro = saiuDoCampo ? erroChavePix(tipoChave, chave) : null;

  return (
    <>
      <Campo rotulo="Tipo de chave">
        {({ atributos, classeErro }) => (
          <select
            {...atributos}
            value={tipoChave}
            onChange={(evento) => {
              aoAlterarTipo(evento.target.value as TipoChavePix);
              aoAlterarChave('');
              setSaiuDoCampo(false);
            }}
            className={'input-padrao' + classeErro}
          >
            {ORDEM_TIPO_CHAVE_PIX.map((tipo) => (
              <option key={tipo} value={tipo}>
                {ROTULO_TIPO_CHAVE_PIX[tipo]}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <Campo
        // A explicação mora no ⓘ: o (opcional) do rótulo já diz que dá para deixar para depois; o que a pessoa
        // não adivinha é que a chave precisa estar no CPF dela (a titularidade é conferida e a chave de outra pessoa não passa).
        rotulo={
          opcional ? (
            <>
              Chave Pix para receber (opcional){' '}
              <Tooltip texto="Para onde vai o dinheiro das suas campanhas. A chave precisa estar no seu CPF. Dá para cadastrar depois, em Minha Conta > Financeiro." direita />
            </>
          ) : (
            'Chave'
          )
        }
        erro={erro ?? undefined}
      >
        {({ atributos, classeErro }) => (
          <input
            {...atributos}
            type={tipoChave === 'email' ? 'email' : 'text'}
            inputMode={entrada.inputMode}
            placeholder={entrada.exemplo}
            autoComplete="off"
            value={chave}
            onChange={(evento) => aoAlterarChave(mascararChavePix(tipoChave, evento.target.value))}
            onBlur={() => setSaiuDoCampo(true)}
            className={'input-padrao' + classeErro}
          />
        )}
      </Campo>
    </>
  );
}
