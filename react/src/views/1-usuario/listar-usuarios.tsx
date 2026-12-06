import { useCallback, useState } from 'react';
import { GenericTable } from '../../components/crud/generic-table';
import { BlocoLogAuditoria } from '../../components/crud/bloco-log-auditoria';
import { BotaoCriar } from '../../components/crud/botao-criar';
import { useCrudModais } from '../../services/constant/hook/use-crud-modais';
import { usuarioApi } from '../../services/1-usuario/api/usuario.api';
import { usuarioPapelApi } from '../../services/2-papel-permissao/api/papel-permissao.api';
import {
  CODIGO_PAPEL_PADRAO,
  compararPorPoder,
  ordemDoFiltroPapel,
  PAPEL_SEM_EXTRA,
} from '../../services/2-papel-permissao/constants/papel-ordem-poder.constants';
import { ModaisUsuario } from './modais-usuario';
import { ModalCriarUsuario } from './modal-criar-usuario';
import type { PropsPagina } from '../../services/router/pagina.type';
import type { UsuarioResponse } from '../../services/1-usuario/type/usuario.type';

interface UsuarioLinha extends UsuarioResponse {
  papel: string;
}

// O papel que TODO cadastro já ganha (CODIGO_PAPEL_PADRAO) não aparece na coluna "papel": seria o mesmo texto em toda
// linha. Só os papéis ALÉM do padrão aparecem; sem nenhum, mostra PAPEL_SEM_EXTRA.

// Usuários do painel (/admin/usuarios). Criar, alterar, consultar e excluir são modais, os mesmos da Bancada.
export function ListarUsuarios({ auth }: PropsPagina) {
  const {
    criando, abrirCriando, fecharCriando, alterando, consultando, excluindo, fecharAlterando, fecharConsultando,
    fecharExcluindo, chaveRecarga, recarregar, acoesCompletas,
  } = useCrudModais<UsuarioLinha>();
  const [ordemPapel, setOrdemPapel] = useState<string[]>([PAPEL_SEM_EXTRA]);

  // useCallback porque a GenericTable usa listar num useEffect. Usuários e vínculos de papel vêm em uma requisição
  // cada e se juntam aqui; se os papéis falharem, a tabela segue sem a coluna.
  const listarUsuarios = useCallback(async (): Promise<UsuarioLinha[]> => {
    const [usuarios, vinculos] = await Promise.all([
      usuarioApi.listar(auth.authFetch),
      usuarioPapelApi.listarTudo(auth.authFetch).catch(() => []),
    ]);

    // Papéis em ordem de poder ("admin, pesquisador", nunca "pesquisador, admin"), e o filtro na mesma ordem.
    const extras = [...vinculos].filter((vinculo) => vinculo.codigoPapel !== CODIGO_PAPEL_PADRAO).sort(compararPorPoder);
    setOrdemPapel(ordemDoFiltroPapel(extras.map((vinculo) => ({ nome: vinculo.nomePapel, ordemExibicao: vinculo.ordemExibicao }))));
    const papeisPorUsuario = new Map<number, string[]>();
    for (const vinculo of extras) {
      const atuais = papeisPorUsuario.get(vinculo.idUsuario) ?? [];
      atuais.push(vinculo.nomePapel);
      papeisPorUsuario.set(vinculo.idUsuario, atuais);
    }

    return usuarios.map((usuario) => ({
      ...usuario,
      papel: papeisPorUsuario.get(usuario.idUsuario)?.join(', ') || PAPEL_SEM_EXTRA,
    }));
  }, [auth.authFetch]);

  return (
    <div className="admin-content-painel">
      <GenericTable<UsuarioLinha>
        titulo="Usuários"
        acaoTopo={<BotaoCriar aoClicar={abrirCriando} />}
        colunas={[
          { chave: 'idUsuario', rotulo: 'id', tipo: 'id' },
          { chave: 'nome', rotulo: 'nome', tipo: 'nome' },
          { chave: 'papel', rotulo: 'papel', tipo: 'texto' },
          { chave: 'email', rotulo: 'email', tipo: 'texto' },
          { chave: 'emailVerificado', rotulo: 'e-mail verificado', tipo: 'simNao', quebrarRotulo: true },
        ]}
        chavePrimaria="idUsuario"
        listar={listarUsuarios}
          chaveRecarga={chaveRecarga}
        acoes={acoesCompletas}
        // Excluir a própria conta é decisão pessoal, não tarefa do painel (como no Google Workspace e no WordPress):
        // vai pela Minha Conta > Privacidade, que pede o e-mail digitado e tem a regra do último administrador.
        acaoIndisponivel={(linha, acao) =>
          acao === 'excluir' && linha.idUsuario === auth.usuario?.idUsuario
            ? 'Para excluir a sua própria conta, use Minha Conta > Privacidade.'
            : undefined
        }
        // Botão de filtro por papel, na mesma linha do filtro de texto, padrão "Todos" (nenhum papel marcado);
        // marcar um ou mais esconde o resto. Opções vêm sozinhas dos valores que já aparecem na coluna "papel"
        // (ver GenericTable); `ordem` só reordena (do maior cargo para o menor), não filtra nada. Array de 1
        // elemento (a API é genérica para 1+ facetas lado a lado, ver GenericTable e a tabela Permissões).
        filtrosFacetados={[{ chave: 'papel', rotulo: 'Papel', ordem: ordemPapel }]}
      />

      {/* "De"/"Para": "nome" é o único campo de texto editável de usuario que faz sentido rastrear assim
          (senha nunca entra no log, ver fn_log_auditoria() [strip de senha_hash]; e-mail não é editável pelo
          painel). */}
      <BlocoLogAuditoria authFetch={auth.authFetch} tabela="usuario" chaveRecarga={chaveRecarga} />

      {criando && (
        <ModalCriarUsuario auth={auth} aoFechar={fecharCriando} aoCriado={recarregar} />
      )}

      <ModaisUsuario
        auth={auth}
        alterando={alterando}
        consultando={consultando}
        excluindo={excluindo}
        fecharAlterando={fecharAlterando}
        fecharConsultando={fecharConsultando}
        fecharExcluindo={fecharExcluindo}
        aoMudar={recarregar}
      />
    </div>
  );
}
