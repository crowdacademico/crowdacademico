import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { ControleLinhas } from '../../components/crud/tabelas/tabela-editavel';
import { TabelaItensOrcamento, type DadosItemOrcamento } from '../../components/crud/tabelas/3-tabela-itens-orcamento';
import { TabelaMarcosCronograma, type DadosMarco } from '../../components/crud/tabelas/4-tabela-marcos-cronograma';
import { useErroToast } from '../../components/layout/toast/use-erro-toast';
import { orcamentoCampanhaApi } from '../../services/13-orcamento-campanha/api/orcamento-campanha.api';
import { marcoCronogramaApi } from '../../services/14-marco-cronograma/api/marco-cronograma.api';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';
import type { OrcamentoCampanhaResponse } from '../../services/13-orcamento-campanha/type/orcamento-campanha.type';
import type { MarcoCronogramaResponse } from '../../services/14-marco-cronograma/type/marco-cronograma.type';

// Orçamento e cronograma de uma campanha (Minhas Campanhas e Bancada). O banco barra item inválido, e o erro
// aparece. As tabelas moram em components/crud/tabelas/.

interface PainelOrcamentoCronogramaProps {
  auth: Pick<UseAuthReturn, 'authFetch'>;
  idCampanha: number;
  podeEditar: boolean;
  // O cronograma pode ficar editável sem o orçamento: depois da aprovação, até a campanha começar (RF-046,
  // fn_congela_marco_cronograma). Sem isto, vale o `podeEditar`.
  podeEditarCronograma?: boolean;
  // `aoCarregar`: callback opcional que devolve os dados toda vez que este painel (re)carrega, para quem usa (o
  // modal de Alterar) manter as CONTAGENS em dia sem duplicar adicionar/remover. Só o Alterar passa isto, o
  // Consultar não precisa.
  aoCarregar?: (orcamento: OrcamentoCampanhaResponse[], cronograma: MarcoCronogramaResponse[]) => void;
  // abaFixa mostra só uma parte (etapas do Criar). Sem ela, as duas aparecem; lado a lado quando o painel passa de
  // 48rem (@3xl, conta o painel, não a tela).
  abaFixa?: 'orcamento' | 'cronograma';
  // `dataInicioCampanha`: mínimo da data prevista de um marco (ver 4-tabela-marcos-cronograma.tsx).
  dataInicioCampanha?: string;
  // Mínimo de marcos: no Criar, as linhas que faltam já aparecem abertas (ver tabela-editavel.tsx).
  minimoMarcos?: number;
  // As linhas digitadas e ainda não gravadas das duas tabelas (ver ControleLinhas).
  controle?: Ref<ControleLinhas>;
}

export function PainelOrcamentoCronograma({
  auth,
  idCampanha,
  podeEditar,
  podeEditarCronograma = podeEditar,
  aoCarregar,
  abaFixa,
  dataInicioCampanha,
  minimoMarcos,
  controle,
}: PainelOrcamentoCronogramaProps) {
  const { reportarErro } = useErroToast();
  const [orcamento, setOrcamento] = useState<OrcamentoCampanhaResponse[]>([]);
  const [cronograma, setCronograma] = useState<MarcoCronogramaResponse[]>([]);
  const mostrarOrcamento = abaFixa !== 'cronograma';
  const mostrarCronograma = abaFixa !== 'orcamento';
  // Título de cada parte só quando as duas aparecem juntas (com `abaFixa`, quem usa já dá o título).
  const titulo = (texto: string) => !abaFixa && <h3 className="titulo-bloco titulo-bloco--linha">{texto}</h3>;
  const juntas = abaFixa === undefined;

  // Ref (não dependência de `carregar`): `aoCarregar` recebe uma arrow function nova a cada render do modal
  // pai; colocá-la nas dependências de `useCallback` recriaria `carregar` toda hora, disparando o efeito de
  // baixo em loop. O ref sempre lê a versão mais recente sem esse risco. Atualizado em `useEffect` (não direto
  // no corpo do componente): mutar ref durante o render é proibido pela regra `react-hooks/refs`.
  const aoCarregarRef = useRef(aoCarregar);
  useEffect(() => {
    aoCarregarRef.current = aoCarregar;
  });

  const carregar = useCallback(() => {
    Promise.all([
      orcamentoCampanhaApi.listar(auth.authFetch, idCampanha).catch(() => []),
      marcoCronogramaApi.listar(auth.authFetch, idCampanha).catch(() => []),
    ])
      .then(([dadosOrcamento, dadosCronograma]) => {
        setOrcamento(dadosOrcamento);
        setCronograma(dadosCronograma);
        aoCarregarRef.current?.(dadosOrcamento, dadosCronograma);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idCampanha]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Toda escrita recarrega as duas listas e devolve se deu certo (a tabela só limpa/fecha a linha quando sim).
  const executar = async (chamada: () => Promise<unknown>): Promise<boolean> => {
    try {
      await chamada();
      carregar();
      return true;
    } catch (erro) {
      reportarErro(erro);
      return false;
    }
  };

  const linhasOrcamento = useRef<ControleLinhas>(null);
  const linhasCronograma = useRef<ControleLinhas>(null);
  useImperativeHandle(controle, () => ({
    temPendente: () => [linhasOrcamento, linhasCronograma].some((tabela) => tabela.current?.temPendente()),
    salvarPendentes: async () => {
      for (const tabela of [linhasOrcamento, linhasCronograma]) {
        if (tabela.current && !(await tabela.current.salvarPendentes())) return false;
      }
      return true;
    },
  }));

  return (
    <div className="@container">
      <div className={juntas ? 'grid grid-cols-1 gap-6 @3xl:grid-cols-2 @3xl:gap-0' : undefined}>
        {mostrarOrcamento && (
          <div className={juntas ? 'min-w-0 @3xl:pr-6' : undefined}>
            {titulo('Orçamento')}
            <TabelaItensOrcamento
              controle={linhasOrcamento}
              itens={orcamento}
              podeEditar={podeEditar}
              aoAdicionar={(dados: DadosItemOrcamento) => executar(() => orcamentoCampanhaApi.criar(auth.authFetch, { idCampanha, ...dados }))}
              aoSalvar={(item, dados) => executar(() => orcamentoCampanhaApi.atualizar(auth.authFetch, item.idOrcamento, dados))}
              aoExcluir={(item) => void executar(() => orcamentoCampanhaApi.remover(auth.authFetch, item.idOrcamento))}
            />
          </div>
        )}

        {mostrarCronograma && (
          <div className={juntas ? 'min-w-0 @3xl:pl-6 @3xl:border-l borda-padrao' : undefined}>
            {titulo('Cronograma')}
            <TabelaMarcosCronograma
              controle={linhasCronograma}
              marcos={cronograma}
              podeEditar={podeEditarCronograma}
              dataInicioCampanha={dataInicioCampanha}
              minimoMarcos={minimoMarcos}
              aoAdicionar={(dados: DadosMarco) => executar(() => marcoCronogramaApi.criar(auth.authFetch, { idCampanha, ...dados }))}
              aoSalvar={(marco, dados) => executar(() => marcoCronogramaApi.atualizar(auth.authFetch, marco.idMarco, dados))}
              aoExcluir={(marco) => void executar(() => marcoCronogramaApi.remover(auth.authFetch, marco.idMarco))}
            />
          </div>
        )}
      </div>
    </div>
  );
}
