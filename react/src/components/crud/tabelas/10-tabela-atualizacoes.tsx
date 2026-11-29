import { CLASSE_COLUNA_CURTA } from '../colunas/4-coluna-curta';
import { CabecalhoAcoes, CelulaAcoes } from '../colunas/5-coluna-acoes';
import { ListaAnexos } from '../lista-anexos';
import { formatarData } from '../../../services/constant/util/formatacao.util';
import {
  classeBadgeSituacaoAtualizacao,
  motivoAtualizacaoNaoEditavel,
  rotuloSituacaoAtualizacao,
} from '../../../services/15-atualizacao-campanha/constants/atualizacao-campanha.constants';
import type { AtualizacaoCampanhaResponse } from '../../../services/15-atualizacao-campanha/type/atualizacao-campanha.type';
import { CaixaTabela } from './caixa-tabela';

// Atualizações publicadas numa campanha (título, anexos, data e situação; o ícone de cada anexo
// diz se é PDF, imagem ou link), com Consultar, Alterar e Excluir, na coluna Ações padrão (a mesma da GenericTable).
// Quem busca e faz a alteração é a tela que usa a tabela.
interface TabelaAtualizacoesProps {
  atualizacoes: AtualizacaoCampanhaResponse[];
  // Abre a atualização inteira num modal (ModalConsultarAtualizacao).
  aoConsultar?: (atualizacao: AtualizacaoCampanhaResponse) => void;
  // Só o dono passa: sem eles, a coluna Ações não aparece e a situação diz "pelo pesquisador".
  aoAlterar?: (atualizacao: AtualizacaoCampanhaResponse) => void;
  aoExcluir?: (atualizacao: AtualizacaoCampanhaResponse) => void;
  // A campanha aceita atualização (ativa, sucesso, não atingida): fora disso, o Alterar fica apagado (91064).
  campanhaAceita?: boolean;
}

export function TabelaAtualizacoes({ atualizacoes, aoConsultar, aoAlterar, aoExcluir, campanhaAceita = true }: TabelaAtualizacoesProps) {
  const doDono = Boolean(aoExcluir);
  const temAcoes = doDono || Boolean(aoConsultar);
  return (
    <CaixaTabela rotulo="Atualizações da campanha">
      <table className="crud-tabela">
        <thead>
          <tr>
            <th>Título</th>
            <th>Anexos</th>
            <th className={CLASSE_COLUNA_CURTA}>Publicada em</th>
            <th className={CLASSE_COLUNA_CURTA}>Situação</th>
            {temAcoes && <CabecalhoAcoes />}
          </tr>
        </thead>
        <tbody>
          {atualizacoes.map((item) => (
            <tr key={item.idAtualizacao}>
              <td data-rotulo="Título">{item.titulo}</td>
              <td data-rotulo="Anexos">
                <ListaAnexos anexos={item.anexos} />
              </td>
              <td data-rotulo="Publicada em" className={CLASSE_COLUNA_CURTA}>{formatarData(item.publicadoEm)}</td>
              <td data-rotulo="Situação" className={CLASSE_COLUNA_CURTA}>
                <span className={classeBadgeSituacaoAtualizacao(item)}>
                  {rotuloSituacaoAtualizacao(item, doDono)}
                </span>
              </td>
              {temAcoes && (
                <CelulaAcoes
                  acoes={{
                    ...(aoConsultar ? { consultar: aoConsultar } : {}),
                    ...(aoAlterar ? { alterar: aoAlterar } : {}),
                    ...(aoExcluir ? { excluir: aoExcluir } : {}),
                  }}
                  linha={item}
                  // O dono sempre exclui mantendo o registro: a que já saiu do ar não exclui de novo.
                  indisponivel={(linha, acao) =>
                    acao === 'alterar'
                      ? motivoAtualizacaoNaoEditavel(linha, campanhaAceita)
                      : acao === 'excluir' && !linha.ativo
                      ? linha.ocultadaModeracao
                        ? 'Excluída pela moderação.'
                        : 'Já excluída: o registro fica guardado.'
                      : undefined
                  }
                />
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </CaixaTabela>
  );
}
