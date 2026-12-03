import { useEffect, useMemo, useState, type ReactNode } from 'react';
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

interface ConfiguracoesProviderProps {
  children: ReactNode;
}

// Carrega uma vez as configurações globais, para qualquer tela ler valores de negócio (taxa, valor mínimo...)
// por obterConfiguracao(), sem escrevê-los no JSX.
export function ConfiguracoesProvider({ children }: ConfiguracoesProviderProps) {
  const [valores, setValores] = useState<Record<string, ValorConfiguracao | null>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<Error | null>(null);

  useEffect(() => {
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
      value={{ carregando, erro, obterConfiguracao, obterNumero }}
    >
      {children}
    </ConfiguracoesContext.Provider>
  );
}
