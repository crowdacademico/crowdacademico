// Comentários de uma campanha (autor, data, texto e posição do endosso), com Endossar/Remover endosso e Excluir para
// o dono da campanha. Usada nos comentários da campanha (views/17-comentario/secao-comentarios-recebidos.tsx: o dono
// age, a gestão só lê) e na Bancada da Campanha.

import { AcaoLinha } from '../acao-linha';
import { CabecalhoAcoes, CelulaAcoesLivre } from '../colunas/5-coluna-acoes';
import { formatarData } from '../../../services/constant/util/formatacao.util';
import type { ComentarioResponse as Comentario } from '../../../services/17-comentario/type/comentario.type';
import { CaixaTabela } from './caixa-tabela';
import { TextoResumido } from '../texto-resumido';

interface TabelaComentariosProps {
  comentarios: Comentario[];
  // Só o dono da campanha endossa e exclui: sem isso a coluna Ações nem aparece.
  ehDono: boolean;
  // Endossar fica indisponível (com o motivo na dica) quando os endossos ativos já chegaram ao limite (configuracoes).
  // As ações só existem para o dono (`ehDono`); para quem só lê, não precisa passar.
  limiteAtingido?: boolean;
  aoAlternarEndosso?: (comentario: Comentario) => void;
  aoExcluir?: (comentario: Comentario) => void;
  // Denunciar o autor à moderação (denúncia contra o perfil, com o comentário no relato).
  aoDenunciar?: (comentario: Comentario) => void;
  // Nome da tabela para o leitor de tela: duas tabelas na mesma tela precisam de nomes diferentes.
  rotulo?: string;
}

export function TabelaComentarios({ comentarios, ehDono, limiteAtingido = false, aoAlternarEndosso, aoExcluir, aoDenunciar, rotulo = 'Comentários da campanha' }: TabelaComentariosProps) {
  return (
    <CaixaTabela rotulo={rotulo}>
      <table className="crud-tabela mb-4">
        <thead>
          <tr>
            {!ehDono && <th className="crud-tabela__col--id">id</th>}
            <th className="crud-tabela__col--texto">Autor</th>
            <th className="crud-tabela__col--curta">Data</th>
            <th>Comentário</th>
            <th className="crud-tabela__col--curta">Endosso</th>
            {ehDono && <CabecalhoAcoes />}
          </tr>
        </thead>
        <tbody>
          {comentarios.map((item) => (
            <tr key={item.idComentario}>
              {!ehDono && <td className="crud-tabela__col--id">{item.idComentario}</td>}
              <td className="crud-tabela__col--texto">{item.nomePesquisador ?? 'Pesquisador removido'}</td>
              <td className="crud-tabela__col--curta">{formatarData(item.criadoEm)}</td>
              <td>
                <TextoResumido texto={item.conteudo} />
              </td>
              <td>{item.endossado ? <span className="badge badge-sucesso">#{item.ordemEndosso}</span> : '-'}</td>
              {ehDono && (
                <CelulaAcoesLivre>
                    <AcaoLinha
                      rotulo={item.endossado ? 'Remover endosso' : 'Endossar'}
                      icone={item.endossado ? 'fa-heart-crack' : 'fa-heart'}
                      onClick={() => aoAlternarEndosso?.(item)}
                      indisponivel={
                        !item.endossado && limiteAtingido
                          ? 'O limite de endossos ativos desta campanha já foi atingido. Remova um endosso para endossar outro comentário.'
                          : undefined
                      }
                    />
                    <AcaoLinha rotulo="Excluir" icone="fa-trash" variante="excluir" onClick={() => aoExcluir?.(item)} />
                    {aoDenunciar && item.idPesquisador !== null && (
                      <AcaoLinha rotulo="Denunciar autor" icone="fa-flag" variante="excluir" onClick={() => aoDenunciar(item)} />
                    )}
                </CelulaAcoesLivre>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </CaixaTabela>
  );
}
