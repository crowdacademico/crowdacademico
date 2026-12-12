import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configuracoesApi } from '../api/configuracoes.api';
import { ConfiguracoesContext, type ValorConfiguracao } from './configuracoes-context';
import type { ConfiguracoesResponse } from '../type/configuracoes.type';

// Converte o `valor` (sempre string ou null na coluna) pro tipo real,
// usando o `tipo` que a própria linha declara (mesmo domínio de
// TIPOS_CONFIGURACAO do lado do Nest, db.types.ts - aqui só o parse, sem
// decisão de negócio nenhuma).
function converterValor(linha: ConfiguracoesResponse): ValorConfiguracao | null {
  if (linha.valor === null) {
    return null;
  }
  switch (linha.tipo) {
    case 'decimal':
    case 'dinheiro':
      return Number(linha.valor);
    case 'inteiro':
      return parseInt(linha.valor, 10);
    case 'booleano':
      return linha.valor === 'true';
    default:
      return linha.valor;
  }
}

// Ao voltar para a aba, os parâmetros são buscados de novo, no máximo uma vez a cada 30 segundos.
const INTERVALO_MINIMO_RECARGA_MS = 30_000;

interface ConfiguracoesProviderProps {
  children: ReactNode;
}

// Carrega as configurações globais, para qualquer tela ler valores de negócio (taxa, valor mínimo...) por
// obterConfiguracao(), sem escrevê-los no JSX. Busca de novo depois de uma alteração (recarregar) e quando a pessoa
// volta para a aba: uma tarifa sincronizada às 5h ou mudada em outra aba aparece sem F5.
export function ConfiguracoesProvider({ children }: ConfiguracoesProviderProps) {
  const [valores, setValores] = useState<Record<string, ValorConfiguracao | null>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<Error | null>(null);

  const ultimaBusca = useRef(0);

  const recarregar = useCallback(() => {
    ultimaBusca.current = Date.now();
    configuracoesApi
      .buscarPublicas()
      .then((linhas) => {
        const mapa: Record<string, ValorConfiguracao | null> = {};
        for (const linha of linhas) {
          if (linha.ativo) {
            mapa[linha.chave] = converterValor(linha);
          }
        }
        setValores(mapa);
      })
      .catch((erroRequisicao: unknown) => {
        setErro(erroRequisicao instanceof Error ? erroRequisicao : new Error(String(erroRequisicao)));
      })
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => {
    recarregar();
    const aoVoltarParaAba = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaBusca.current >= INTERVALO_MINIMO_RECARGA_MS) {
        recarregar();
      }
    };
    document.addEventListener('visibilitychange', aoVoltarParaAba);
    return () => document.removeEventListener('visibilitychange', aoVoltarParaAba);
  }, [recarregar]);

  // valorPadrao é obrigatório aqui de propósito: enquanto `carregando` (ou
  // se a chave não existir/estiver inativa), a tela precisa de algo pra
  // mostrar sem cair de volta pra um número escrito à mão em cada
  // componente - o padrão fica declarado UMA vez, no lugar que chama.
  const obterConfiguracao = useMemo(
    () =>
      (chave: string, valorPadrao: ValorConfiguracao): ValorConfiguracao | null =>
        chave in valores ? valores[chave] : valorPadrao,
    [valores],
  );
  const obterNumero = useMemo(
    () =>
      (chave: string, valorPadrao: number): number => {
        const valor = chave in valores ? valores[chave] : valorPadrao;
        return typeof valor === 'number' ? valor : valorPadrao;
      },
    [valores],
  );

  return (
    <ConfiguracoesContext.Provider
      value={{ carregando, erro, obterConfiguracao, obterNumero, recarregar }}
    >
      {children}
    </ConfiguracoesContext.Provider>
  );
}
