import { useCallback, useState } from 'react';

// Estado dos modais de uma listagem (criando, alterando, consultando, excluindo, recarga). Guarda o objeto
// inteiro; quem chama tira o id se o modal só precisar dele.
export function useCrudModais<T>() {
  const [criando, setCriando] = useState(false);
  const [alterando, setAlterando] = useState<T | null>(null);
  const [consultando, setConsultando] = useState<T | null>(null);
  const [excluindo, setExcluindo] = useState<T | null>(null);
  // Mudar a chave recria o listar do pai e faz a GenericTable buscar de novo; quem decide quando é o pai.
  const [chaveRecarga, setChaveRecarga] = useState(0);
  const recarregar = useCallback(() => setChaveRecarga((atual) => atual + 1), []);

  return {
    criando,
    abrirCriando: () => setCriando(true),
    fecharCriando: () => setCriando(false),
    alterando,
    setAlterando,
    fecharAlterando: () => setAlterando(null),
    consultando,
    setConsultando,
    fecharConsultando: () => setConsultando(null),
    excluindo,
    setExcluindo,
    fecharExcluindo: () => setExcluindo(null),
    chaveRecarga,
    recarregar,
    // Pronto pra espalhar em `acoes` do GenericTable quando a tela usa as
    // 3 ações de verdade (Alterar/Consultar/Excluir) - telas com menos
    // ações montam o objeto próprio só com as chaves que têm handler.
    acoesCompletas: {
      alterar: setAlterando,
      consultar: setConsultando,
      excluir: setExcluindo,
    },
  };
}
