import { TabelaEditavel } from './tabela-editavel';
import type { Ref } from 'react';
import type { ColunaEditavel, ControleLinhas } from './tabela-editavel';
import { InputDinheiro } from '../../input/input-dinheiro';
import { useToast } from '../../layout/toast/use-toast';
import { formatarMoeda } from '../../../services/constant/util/formatacao.util';
import type { OrcamentoCampanhaResponse } from '../../../services/13-orcamento-campanha/type/orcamento-campanha.type';

// Itens de orçamento de uma campanha (categoria, descrição opcional e valor, RF-042), com edição na linha. Usada pelo
// painel de Orçamento e Cronograma (views/12-campanha/painel-orcamento-cronograma.tsx), que busca e salva.

export interface DadosItemOrcamento {
  categoria: string;
  descricao?: string;
  valor: number;
}

interface FormItem {
  categoria: string;
  descricao: string;
  valor: string;
}

const FORM_VAZIO: FormItem = { categoria: '', descricao: '', valor: '' };

// Descrição vazia vai como ausente: o Nest grava NULL (e, ao editar, apaga a descrição antiga).
const paraDados = (form: FormItem): DadosItemOrcamento | null =>
  form.categoria && form.valor
    ? { categoria: form.categoria, descricao: form.descricao.trim() || undefined, valor: Number(form.valor) }
    : null;

// Dica (ⓘ) do cabeçalho Categoria, no Criar e no Alterar: o que pôr ali não é óbvio.
const DICA_CATEGORIA_ORCAMENTO =
  'O tipo de gasto do projeto. Exemplos: Equipamentos, Material de consumo, Viagens, Serviços de terceiros, Bolsas, Publicação de artigo.';

const COLUNAS: ColunaEditavel<OrcamentoCampanhaResponse, FormItem>[] = [
  {
    rotulo: 'Categoria',
    dica: DICA_CATEGORIA_ORCAMENTO,
    exibir: (item) => item.categoria,
    campo: (form, mudar) => (
      <input type="text" aria-label="Categoria do item" placeholder="Ex.: Material de consumo" value={form.categoria} onChange={(evento) => mudar({ categoria: evento.target.value })} className="input-padrao" />
    ),
  },
  {
    rotulo: 'Descrição (opcional)',
    exibir: (item) => item.descricao ?? '',
    campo: (form, mudar) => (
      <input type="text" aria-label="Descrição do item (opcional)" placeholder="Ex.: Reagentes e frascos de coleta" value={form.descricao} onChange={(evento) => mudar({ descricao: evento.target.value })} className="input-padrao" />
    ),
  },
  {
    rotulo: 'Valor',
    exibir: (item) => formatarMoeda(item.valor),
    campo: (form, mudar) => (
      <InputDinheiro aria-label="Valor do item" placeholder="Valor" valor={form.valor} aoMudar={(valor) => mudar({ valor })} />
    ),
  },
];

interface TabelaItensOrcamentoProps {
  itens: OrcamentoCampanhaResponse[];
  podeEditar: boolean;
  aoAdicionar: (dados: DadosItemOrcamento) => Promise<boolean>;
  aoSalvar: (item: OrcamentoCampanhaResponse, dados: DadosItemOrcamento) => Promise<boolean>;
  aoExcluir: (item: OrcamentoCampanhaResponse) => void;
  controle?: Ref<ControleLinhas>;
}

export function TabelaItensOrcamento({ itens, podeEditar, aoAdicionar, aoSalvar, aoExcluir, controle }: TabelaItensOrcamentoProps) {
  const { mostrar } = useToast();
  // Campo obrigatório vazio: avisa em vez de o botão não fazer nada.
  const conferir = (form: FormItem, enviar: (dados: DadosItemOrcamento) => Promise<boolean>) => {
    const dados = paraDados(form);
    if (dados) return enviar(dados);
    mostrar('Preencha a categoria e o valor do item.', 'Ou limpe a linha para seguir sem ela.', 'aviso');
    return Promise.resolve(false);
  };

  return (
    <>
      <TabelaEditavel
        linhas={itens}
        chave={(item) => item.idOrcamento}
        colunas={COLUNAS}
        formVazio={FORM_VAZIO}
        paraForm={(item) => ({ categoria: item.categoria, descricao: item.descricao ?? '', valor: String(item.valor) })}
        podeEditar={podeEditar}
        aoAdicionar={(form) => conferir(form, aoAdicionar)}
        aoSalvar={(item, form) => conferir(form, (dados) => aoSalvar(item, dados))}
        aoExcluir={aoExcluir}
        controle={controle}
      />
    </>
  );
}
