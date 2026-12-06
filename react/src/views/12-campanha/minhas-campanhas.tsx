import { useCallback } from 'react';
import { AvisoSoPesquisador } from '../../components/crud/aviso-so-pesquisador';
import { GenericTable } from '../../components/crud/generic-table';
import { BotaoCriar } from '../../components/crud/botao-criar';
import { campanhaApi } from '../../services/12-campanha/api/campanha.api';
import { ORDEM_ROTULOS_STATUS_CAMPANHA, rotuloStatusCampanha } from '../../services/12-campanha/constants/status-campanha.constants';
import { useSituacaoPesquisador } from '../../services/6-perfil-pesquisador/hook/use-situacao-pesquisador';
import { useCrudModais } from '../../services/constant/hook/use-crud-modais';
import { ModalAlterarCampanha } from './modal-alterar-campanha';
import { ModalConsultarCampanha } from './modal-consultar-campanha';
import { ModalCriarCampanha } from './modal-criar-campanha';
import { ModalExcluirCampanha } from './modal-excluir-campanha';
import { renderizarArrecadado, renderizarStatus, textoStatus } from './colunas-campanha';
import type { PropsPagina } from '../../services/router/pagina.type';
import type { CampanhaResponse } from '../../services/12-campanha/type/campanha.type';

interface MinhaCampanhaLinha extends Omit<CampanhaResponse, 'status'> {
  status: string;
  statusOriginal: CampanhaResponse['status'];
}

// As campanhas da própria conta, em qualquer status. Rascunho abre o passo a passo; aprovada mostra os campos
// travados. Criar só aparece para pesquisador ativo (a condição de pol_campanha_insert); os outros veem o porquê.
export function MinhasCampanhas({ auth }: PropsPagina) {
  const idUsuario = auth.usuario?.idUsuario ?? null;
  const statusPesquisador = useSituacaoPesquisador(auth.authFetch, auth.usuario);
  const {
    criando, abrirCriando, fecharCriando, alterando, consultando, excluindo, fecharAlterando, fecharConsultando,
    fecharExcluindo, chaveRecarga, recarregar, acoesCompletas,
  } = useCrudModais<MinhaCampanhaLinha>();

  const listar = useCallback(async (): Promise<MinhaCampanhaLinha[]> => {
    if (idUsuario === null) {
      return [];
    }
    const campanhas = await campanhaApi.listar(auth.authFetch, { idUsuario });
    return campanhas.map((campanha) => ({
      ...campanha,
      status: rotuloStatusCampanha(campanha),
      statusOriginal: campanha.status,
    }));
  }, [auth.authFetch, idUsuario]);

  const podeCriar = statusPesquisador === 'ativo';

  return (
    <div className="admin-content-painel">
      {statusPesquisador !== null && !podeCriar && (
        <AvisoSoPesquisador situacao={statusPesquisador} fazem="criam campanhas" fazer="criar campanhas" className="mb-6" />
      )}

      <GenericTable<MinhaCampanhaLinha>
        titulo="Minhas Campanhas"
        ajuda="Crie, acompanhe e ajuste as suas campanhas. Os comentários recebidos ficam no Consultar."
        acaoTopo={
          podeCriar && (
            <BotaoCriar rotulo="Criar campanha" aoClicar={abrirCriando} />
          )
        }
        colunas={[
          { chave: 'idCampanha', rotulo: 'id', tipo: 'id' },
          { chave: 'titulo', rotulo: 'título', tipo: 'nome', umaLinha: true },
          { chave: 'status', rotulo: 'situação', tipo: 'status', renderizar: renderizarStatus, textoExibido: textoStatus },
          { chave: 'metaFinanceira', rotulo: 'meta', tipo: 'dinheiro' },
          { chave: 'valorBrutoArrecadado', rotulo: 'arrecadado', tipo: 'dinheiro', renderizar: renderizarArrecadado },
          { chave: 'dataFim', rotulo: 'termina em', tipo: 'data' },
        ]}
        chavePrimaria="idCampanha"
        vazio={{
          icone: 'fa-flask',
          titulo: 'Você ainda não tem campanhas.',
          texto: podeCriar
            ? 'Clique em "Criar campanha" para começar: dados, orçamento, cronograma e, se quiser, o Mural dos apoiadores.'
            : 'Campanhas são criadas por pesquisadores (veja o aviso no topo da página).',
        }}
        listar={listar}
          chaveRecarga={chaveRecarga}
        acoes={acoesCompletas}
        filtrosFacetados={[
          { chave: 'status', rotulo: 'Situação', ordem: ORDEM_ROTULOS_STATUS_CAMPANHA },
        ]}
      />

      {criando && (
        <ModalCriarCampanha auth={auth} comRecompensas aoMudar={recarregar} aoFechar={fecharCriando} />
      )}

      {alterando?.statusOriginal === 'rascunho' && (
        <ModalCriarCampanha auth={auth} idRascunho={alterando.idCampanha} comRecompensas aoMudar={recarregar} aoFechar={fecharAlterando} />
      )}

      {alterando && alterando.statusOriginal !== 'rascunho' && (
        <ModalAlterarCampanha
          auth={auth}
          idCampanha={alterando.idCampanha}
          ehDono
          aoMudar={recarregar}
          aoFechar={fecharAlterando}
        />
      )}

      {consultando && (
        <ModalConsultarCampanha auth={auth} idCampanha={consultando.idCampanha} comoDono aoFechar={fecharConsultando} />
      )}

      {excluindo && (
        <ModalExcluirCampanha
          auth={auth}
          campanha={{ ...excluindo, status: excluindo.statusOriginal }}
          aoExcluida={recarregar}
          aoFechar={fecharExcluindo}
        />
      )}
    </div>
  );
}
