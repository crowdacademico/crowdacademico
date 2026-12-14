import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { AcaoLinha } from '../acao-linha';
import { CabecalhoAcoes, CelulaAcoesLivre } from '../colunas/5-coluna-acoes';
import { Tooltip } from '../../layout/tooltip';

// Base das tabelas com edição na própria linha (links acadêmicos, itens de orçamento, marcos de cronograma):
// cada linha mostra Alterar/Excluir (sem Consultar: a linha já mostra tudo, e o texto longo tem "ler tudo"); Alterar
// troca a linha por campos com Salvar/Cancelar; a última linha adiciona um registro novo. A tabela só mostra e edita:
// quem busca e salva os dados é quem usa a tabela (`aoAdicionar`/`aoSalvar`/`aoExcluir`).

export interface ColunaEditavel<T, F> {
  rotulo: string;
  // Explicação com exemplos num ⓘ ao lado do nome da coluna (ex.: o que é a Categoria do orçamento).
  dica?: string;
  centralizada?: boolean;
  exibir: (linha: T) => ReactNode;
  // Campo usado na linha em edição e na linha de adicionar. `editavel: false`: a coluna só aparece no adicionar;
  // na linha em edição continua mostrando o valor (ex.: o tipo de um link, que não muda depois de criado).
  campo: (form: F, mudar: (parcial: Partial<F>) => void) => ReactNode;
  editavel?: boolean;
  // A coluna que fica com o espaço que sobra (o texto longo da tabela, ex.: a URL); as outras ficam só com o que o
  // conteúdo e os campos da linha de adicionar pedem.
  principal?: boolean;
}

// O que o modal em volta usa para não perder o que foi digitado sem clicar em "+ adicionar" (ou em Salvar, na edição).
export interface ControleLinhas {
  temPendente: () => boolean;
  // Grava as linhas preenchidas e ignora as vazias. false = alguma ficou (incompleta ou recusada), com o aviso na tela.
  salvarPendentes: () => Promise<boolean>;
}

const iguais = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

interface TabelaEditavelProps<T, F> {
  linhas: T[];
  chave: (linha: T) => number;
  colunas: ColunaEditavel<T, F>[];
  formVazio: F;
  paraForm: (linha: T) => F;
  // Devolvem `true` quando deu certo: só então a linha de adicionar se limpa / a edição fecha.
  aoAdicionar: (form: F) => Promise<boolean>;
  aoSalvar: (linha: T, form: F) => Promise<boolean>;
  aoExcluir: (linha: T) => void;
  podeEditar?: boolean;
  podeAdicionar?: boolean;
  // Mínimo de registros que a tabela pede (ex.: 3 marcos no cronograma): enquanto faltar, aparecem linhas de
  // adicionar até completar o mínimo, já abertas; depois, só uma. Cada linha salva sozinha no "+ adicionar".
  minimoLinhas?: number;
  controle?: Ref<ControleLinhas>;
  // Avisa quando passa a ter (ou deixa de ter) linha digitada e não gravada: o modal liga o Salvar por causa dela.
  aoMudarPendente?: (pendente: boolean) => void;
}

const classeCelula = (centralizada?: boolean) => (centralizada ? 'crud-tabela__celula--centralizada' : undefined);

export function TabelaEditavel<T, F>({
  linhas,
  chave,
  colunas,
  formVazio,
  paraForm,
  aoAdicionar,
  aoSalvar,
  aoExcluir,
  podeEditar = true,
  podeAdicionar = podeEditar,
  minimoLinhas = 0,
  controle,
  aoMudarPendente,
}: TabelaEditavelProps<T, F>) {
  // Um formulário por linha de adicionar; a linha i que não está no array usa o formVazio.
  const [novos, setNovos] = useState<F[]>([]);
  const quantasNovas = Math.max(1, minimoLinhas - linhas.length);
  const [idEditando, setIdEditando] = useState<number | null>(null);
  const [edicao, setEdicao] = useState<F>(formVazio);

  const formNovo = (indice: number): F => novos[indice] ?? formVazio;
  const mudarNovo = (indice: number) => (parcial: Partial<F>) =>
    setNovos((atuais) => {
      const proximos = [...atuais];
      for (let i = proximos.length; i < indice; i++) proximos[i] = formVazio;
      proximos[indice] = { ...(atuais[indice] ?? formVazio), ...parcial };
      return proximos;
    });
  const mudarEdicao = (parcial: Partial<F>) => setEdicao((atual) => ({ ...atual, ...parcial }));

  // Deu certo: a linha salva sai do array (vira registro), e as outras continuam com o que já foi digitado.
  // A linha que já está sendo gravada não é enviada de novo ("+ adicionar" seguido de "Próximo").
  const enviando = useRef(new Map<F, Promise<boolean>>());
  const adicionar = (form: F): Promise<boolean> => {
    const emAndamento = enviando.current.get(form);
    if (emAndamento) return emAndamento;
    const envio = aoAdicionar(form)
      .then((deuCerto) => {
        if (deuCerto) setNovos((atuais) => atuais.filter((novo) => novo !== form));
        return deuCerto;
      })
      .finally(() => enviando.current.delete(form));
    enviando.current.set(form, envio);
    return envio;
  };

  const salvar = async (linha: T): Promise<boolean> => {
    const deuCerto = await aoSalvar(linha, edicao);
    if (deuCerto) setIdEditando(null);
    return deuCerto;
  };

  const novosPreenchidos = novos.filter((form) => !iguais(form, formVazio));
  const linhaAlterada = linhas.find((linha) => idEditando === chave(linha) && !iguais(edicao, paraForm(linha)));
  const pendente = novosPreenchidos.length > 0 || linhaAlterada !== undefined;
  useEffect(() => {
    aoMudarPendente?.(pendente);
  }, [aoMudarPendente, pendente]);
  useImperativeHandle(controle, () => ({
    temPendente: () => pendente,
    salvarPendentes: async () => {
      if (linhaAlterada !== undefined && !(await salvar(linhaAlterada))) return false;
      for (const form of novosPreenchidos) {
        if (!(await adicionar(form))) return false;
      }
      return true;
    },
  }));

  return (
    <>
      <div className="crud-tabela__wrapper">
        <table className={'crud-tabela mb-3' + (colunas.some((coluna) => coluna.principal) ? ' crud-tabela--com-principal' : '')}>
          <thead>
            <tr>
              {colunas.map((coluna) => (
                <th
                  key={coluna.rotulo}
                  className={[classeCelula(coluna.centralizada), coluna.principal && 'crud-tabela__col--principal'].filter(Boolean).join(' ') || undefined}
                >
                  {coluna.rotulo}
                  {coluna.dica && <> <Tooltip texto={coluna.dica} baixo esquerda /></>}
                </th>
              ))}
              {podeEditar && <CabecalhoAcoes />}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => {
              const emEdicao = idEditando === chave(linha);
              return (
                <tr key={chave(linha)}>
                  {colunas.map((coluna) => (
                    <td key={coluna.rotulo} className={classeCelula(coluna.centralizada)}>
                      {emEdicao && coluna.editavel !== false ? coluna.campo(edicao, mudarEdicao) : coluna.exibir(linha)}
                    </td>
                  ))}
                  {podeEditar && (
                    <CelulaAcoesLivre>
                        {emEdicao ? (
                          <>
                            <AcaoLinha rotulo="Salvar" icone="fa-check" variante="escolher" onClick={() => void salvar(linha)} />
                            <AcaoLinha rotulo="Cancelar" icone="fa-xmark" onClick={() => setIdEditando(null)} />
                          </>
                        ) : (
                          <>
                            <AcaoLinha
                              rotulo="Alterar"
                              icone="fa-pen"
                              variante="alterar"
                              onClick={() => {
                                setIdEditando(chave(linha));
                                setEdicao(paraForm(linha));
                              }}
                            />
                            <AcaoLinha rotulo="Excluir" icone="fa-trash" variante="excluir" onClick={() => aoExcluir(linha)} />
                          </>
                        )}
                    </CelulaAcoesLivre>
                  )}
                </tr>
              );
            })}
            {podeAdicionar &&
              Array.from({ length: quantasNovas }, (_, indice) => (
                <tr key={`novo-${indice}`}>
                  {colunas.map((coluna) => (
                    <td key={coluna.rotulo}>{coluna.campo(formNovo(indice), mudarNovo(indice))}</td>
                  ))}
                  <CelulaAcoesLivre>
                    <button type="button" className="btn btn-sucesso btn-pequeno whitespace-nowrap" onClick={() => void adicionar(formNovo(indice))}>
                      + adicionar
                    </button>
                  </CelulaAcoesLivre>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

    </>
  );
}
