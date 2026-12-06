import { useCallback, useEffect, useState, type DependencyList } from 'react';
import { useErroToast } from '../../../components/layout/toast/use-erro-toast';

type ErrosDaTela = Pick<ReturnType<typeof useErroToast>, 'erro' | 'reportarErro' | 'limparErro'>;

interface OpcoesBuscar<T> {
  // "Carregar para editar": roda quando o dado chega, para preencher o formulário da tela (ex.: o texto do termo,
  // os campos da campanha). O dado continua em `dado` também.
  aoChegar?: (dado: T) => void;
  // O useErroToast da própria tela, quando o erro de carregar e o de salvar devem aparecer no mesmo lugar.
  erros?: ErrosDaTela;
  // A tela mostra o `erro` devolvido (ver useErroToast, `mostraTexto`): o aviso flutuante não repete a frase.
  mostraTexto?: boolean;
}

// Buscar quando as dependências mudam: Carregando, resultado e erro (texto + aviso). Resposta atrasada é
// descartada, e no erro o dado fica com o último valor bom. recarregar() busca de novo.
export function useBuscar<T>(buscar: () => Promise<T>, dependencias: DependencyList, opcoes: OpcoesBuscar<T> = {}) {
  const errosProprios = useErroToast({ mostraTexto: opcoes.mostraTexto });
  const { erro, reportarErro, limparErro } = opcoes.erros ?? errosProprios;
  const [dado, setDado] = useState<T | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let vigente = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCarregando(true);
    limparErro();
    buscar()
      .then((resultado) => {
        if (!vigente) return;
        setDado(resultado);
        opcoes.aoChegar?.(resultado);
      })
      .catch((erroRequisicao: unknown) => {
        if (vigente) reportarErro(erroRequisicao);
      })
      .finally(() => {
        if (vigente) setCarregando(false);
      });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencias, versao]);

  const recarregar = useCallback(() => setVersao((atual) => atual + 1), []);

  return { dado, carregando, erro, reportarErro, limparErro, recarregar };
}
