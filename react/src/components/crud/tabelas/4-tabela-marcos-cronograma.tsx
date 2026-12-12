import type { Ref } from 'react';
import { TabelaEditavel, type ColunaEditavel, type ControleLinhas } from './tabela-editavel';
import { formatarData } from '../../../services/constant/util/formatacao.util';
import type { MarcoCronogramaResponse } from '../../../services/14-marco-cronograma/type/marco-cronograma.type';
import { dataLocal, inicioDoDia } from '../../../services/12-campanha/util/prazo-campanha.util';
import { useRegrasCampanha } from '../../../services/12-campanha/hook/use-regras-campanha';
import { useToast } from '../../layout/toast/use-toast';

// Marcos do cronograma de uma campanha (título, descrição opcional e data prevista, RF-044), com edição na linha.
// Usada pelo painel de Orçamento e Cronograma (views/12-campanha/painel-orcamento-cronograma.tsx), que busca e salva.

export interface DadosMarco {
  titulo: string;
  descricao?: string;
  dataPrevista: string;
}

interface FormMarco {
  titulo: string;
  descricao: string;
  dataPrevista: string;
}

const FORM_VAZIO: FormMarco = { titulo: '', descricao: '', dataPrevista: '' };

// Descrição vazia vai como ausente: o Nest grava NULL (e, ao editar, apaga a descrição antiga), como no orçamento.
const paraDados = (form: FormMarco): DadosMarco | null =>
  form.titulo && form.dataPrevista
    ? { titulo: form.titulo, descricao: form.descricao.trim() || undefined, dataPrevista: inicioDoDia(form.dataPrevista) }
    : null;

interface TabelaMarcosCronogramaProps {
  marcos: MarcoCronogramaResponse[];
  podeEditar: boolean;
  // `min` da data prevista. Só mínimo, de propósito: RF-045/fn_valida_data_marco_cronograma barram data anterior
  // ao início, mas permitem passar do fim (a divulgação de resultado costuma vir depois do prazo).
  dataInicioCampanha?: string;
  // Mínimo de marcos (minimo_marcos_cronograma): as linhas que faltam já aparecem abertas.
  minimoMarcos?: number;
  aoAdicionar: (dados: DadosMarco) => Promise<boolean>;
  aoSalvar: (marco: MarcoCronogramaResponse, dados: DadosMarco) => Promise<boolean>;
  aoExcluir: (marco: MarcoCronogramaResponse) => void;
  controle?: Ref<ControleLinhas>;
}

export function TabelaMarcosCronograma({
  marcos,
  podeEditar,
  dataInicioCampanha,
  minimoMarcos,
  aoAdicionar,
  aoSalvar,
  aoExcluir,
  controle,
}: TabelaMarcosCronogramaProps) {
  // Limite da descrição lido de Parâmetros (limite_caracteres_descricao_marco); quem barra de verdade é o banco
  // (fn_valida_limite_texto_livre). O maxLength só evita a pessoa descobrir o limite num erro depois.
  const { limiteDescricaoMarco } = useRegrasCampanha();
  const { mostrar } = useToast();
  // Campo obrigatório vazio: avisa em vez de o botão não fazer nada.
  const conferir = (form: FormMarco, enviar: (dados: DadosMarco) => Promise<boolean>) => {
    const dados = paraDados(form);
    if (dados) return enviar(dados);
    mostrar('Preencha o título e a data prevista do marco.', 'Ou limpe a linha para seguir sem ela.', 'aviso');
    return Promise.resolve(false);
  };

  const colunas: ColunaEditavel<MarcoCronogramaResponse, FormMarco>[] = [
    {
      rotulo: 'Título',
      exibir: (marco) => marco.titulo,
      campo: (form, mudar) => (
        <input type="text" aria-label="Título do marco" placeholder="Ex.: Coleta das amostras" value={form.titulo} onChange={(evento) => mudar({ titulo: evento.target.value })} className="input-padrao" />
      ),
    },
    {
      rotulo: 'Descrição (opcional)',
      exibir: (marco) => marco.descricao ?? '',
      campo: (form, mudar) => (
        <input
          type="text"
          aria-label="Descrição do marco (opcional)"
          placeholder="Ex.: Envio dos filtros para análise por PCR"
          value={form.descricao}
          maxLength={limiteDescricaoMarco}
          onChange={(evento) => mudar({ descricao: evento.target.value })}
          className="input-padrao"
        />
      ),
    },
    {
      rotulo: 'Data prevista',
      centralizada: true,
      exibir: (marco) => formatarData(marco.dataPrevista),
      campo: (form, mudar) => (
        <input
          type="date"
          aria-label="Data prevista do marco"
          value={form.dataPrevista}
          min={dataInicioCampanha}
          onChange={(evento) => mudar({ dataPrevista: evento.target.value })}
          className="input-padrao"
        />
      ),
    },
  ];

  return (
    <>
      <TabelaEditavel
        linhas={marcos}
        chave={(marco) => marco.idMarco}
        colunas={colunas}
        formVazio={FORM_VAZIO}
        paraForm={(marco) => ({ titulo: marco.titulo, descricao: marco.descricao ?? '', dataPrevista: dataLocal(marco.dataPrevista) })}
        podeEditar={podeEditar}
        minimoLinhas={minimoMarcos}
        aoAdicionar={(form) => conferir(form, aoAdicionar)}
        aoSalvar={(marco, form) => conferir(form, (dados) => aoSalvar(marco, dados))}
        aoExcluir={aoExcluir}
        controle={controle}
      />
    </>
  );
}
