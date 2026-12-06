import { useCallback } from 'react';
import { GenericTable } from '../../components/crud/generic-table';
import { BlocoLogAuditoria } from '../../components/crud/bloco-log-auditoria';
import { BotaoCriar } from '../../components/crud/botao-criar';
import { useCrudModais } from '../../services/constant/hook/use-crud-modais';
import { areaConhecimentoApi } from '../../services/8-area-conhecimento/api/area-conhecimento.api';
import { ModalCriarAreaConhecimento } from './modal-criar-area-conhecimento';
import {
  ModalAlterarAreaConhecimento,
  ModalConsultarAreaConhecimento,
  ModalExcluirAreaConhecimento,
} from './modal-area-conhecimento';
import type { PropsPagina } from '../../services/router/pagina.type';
import type { AreaConhecimentoResponse } from '../../services/8-area-conhecimento/type/area-conhecimento.type';

// Aba "Áreas do Conhecimento" do painel admin: rota /admin/areas-conhecimento. Criar/Alterar/Consultar/Excluir
// em modal, mesmo padrão de listar-usuarios.tsx/listar-motivos-denuncia.tsx.
export function ListarAreasConhecimento({ auth }: PropsPagina) {
  const {
    criando, abrirCriando, fecharCriando, alterando, consultando, excluindo, fecharAlterando, fecharConsultando,
    fecharExcluindo, chaveRecarga, recarregar, acoesCompletas,
  } = useCrudModais<AreaConhecimentoResponse>();

  // Grande área tem nomePai "Base, <nome>": a faceta separa por vírgula, e a linha aparece em "Base" e no filtro
  // do próprio nome. A célula mostra só "Base" (renderizar).
  const listarAreas = useCallback(
    (): Promise<AreaConhecimentoResponse[]> =>
      areaConhecimentoApi.listar(auth.authFetch).then((lista) =>
        lista.map((area) => ({
          ...area,
          nomePai: area.idPai === null ? `Base, ${area.nome}` : area.nomePai,
        })),
      ),
    [auth.authFetch],
  );

  return (
    <div className="admin-content-painel">
      <GenericTable<AreaConhecimentoResponse>
        titulo="Áreas do Conhecimento"
        acaoTopo={<BotaoCriar aoClicar={abrirCriando} />}
        // Ordem "id, nome, ...": padroniza com as outras tabelas (Usuários/Pesquisadores/Campanhas colocam
        // "nome" logo depois de "id").
        colunas={[
          { chave: 'idAreaConhecimento', rotulo: 'id', tipo: 'id' },
          { chave: 'nome', rotulo: 'nome', tipo: 'nome' },
          { chave: 'codigoCnpq', rotulo: 'código CNPq', tipo: 'codigo' },
          {
            chave: 'nomePai',
            rotulo: 'grande área',
            tipo: 'texto',
            // Célula mostra só "Base" pras 9 raízes - o valor de verdade
            // (com a vírgula, ver listarAreas acima) é só pro filtro.
            renderizar: (linha) => (linha.idPai === null ? 'Base' : linha.nomePai),
            textoExibido: (linha) => (linha.idPai === null ? 'Base' : (linha.nomePai ?? '')),
          },
          { chave: 'ativo', rotulo: 'ativo', tipo: 'simNao' },
        ]}
        chavePrimaria="idAreaConhecimento"
        listar={listarAreas}
          chaveRecarga={chaveRecarga}
        acoes={acoesCompletas}
        // Escolher uma grande área de verdade no filtro mostra só as áreas filhas dela. "Base" é a opção
        // especial para as 9 grandes áreas em si (topo da hierarquia, sem pai): sem ela, elas simplesmente
        // sumiriam de qualquer filtro ativo, sem nenhum jeito de isolar só elas; `ordem: ['Base']` fixa essa
        // opção primeiro na lista, o resto continua alfabético.
        filtrosFacetados={[{ chave: 'nomePai', rotulo: 'Grande área', ordem: ['Base'] }]}
      />
      <BlocoLogAuditoria authFetch={auth.authFetch} tabela="area_conhecimento" chaveRecarga={chaveRecarga} />

      {criando && (
        <ModalCriarAreaConhecimento auth={auth} aoFechar={fecharCriando} aoCriado={recarregar} />
      )}

      {alterando && (
        <ModalAlterarAreaConhecimento
          auth={auth}
          area={alterando}
          aoFechar={fecharAlterando}
          aoAtualizado={recarregar}
        />
      )}

      {consultando && (
        <ModalConsultarAreaConhecimento area={consultando} aoFechar={fecharConsultando} />
      )}

      {excluindo && (
        <ModalExcluirAreaConhecimento
          auth={auth}
          area={excluindo}
          aoFechar={fecharExcluindo}
          aoExcluido={recarregar}
        />
      )}
    </div>
  );
}
