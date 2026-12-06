import { useState } from 'react';
import { termoUsoApi } from '../../services/5-termo-uso/api/termo-uso.api';
import { useBuscar } from '../../services/constant/hook/use-buscar';
import { ModalTermo } from '../../components/crud/modal-termo';
import { RodapeAcoes } from '../../components/crud/rodape-acoes';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';

interface TelaAceiteTermoUsoProps {
  auth: Pick<UseAuthReturn, 'authFetch' | 'logout' | 'renovarSessaoAgora'>;
}

// RF-015: com termo novo pendente, esta tela toma o lugar do conteúdo até o aceite. O backend também recusa
// as outras rotas (403 TERMO_PENDENTE). Aceitar renova a sessão, já sem a pendência.
export function TelaAceiteTermoUso({ auth }: TelaAceiteTermoUsoProps) {
  // Muda a cada aceite: com outro termo ainda pendente, a tela continua e busca o próximo; sem pendência, o painel
  // já tomou o lugar dela e a busca nem roda.
  const [aceites, setAceites] = useState(0);
  const {
    dado: termo,
    carregando,
    erro,
    reportarErro,
    limparErro,
    recarregar,
  } = useBuscar(() => termoUsoApi.buscarPendente(auth.authFetch), [aceites], {
    mostraTexto: true,
  });
  const dePesquisador = termo?.tipo === 'upgrade_pesquisador';
  const nomeTermo = dePesquisador ? 'Termo de Pesquisador' : 'Termo de Uso';
  const [aceitando, setAceitando] = useState(false);

  const aceitar = async () => {
    if (!termo) return;
    limparErro();
    setAceitando(true);
    try {
      await termoUsoApi.aceitar(auth.authFetch, termo.idTermo);
      await auth.renovarSessaoAgora();
      setAceites((total) => total + 1);
    } catch (erroRequisicao) {
      reportarErro(erroRequisicao);
      // 409: a versão vigente mudou enquanto a pessoa lia; mostra a nova.
      recarregar();
    } finally {
      setAceitando(false);
    }
  };

  // O X e o Esc encerram a sessão, como "Sair": com termo pendente só dá para ler, aceitar ou sair (RF-015).
  return (
    <ModalTermo
      titulo={nomeTermo}
      versao={termo?.versao}
      conteudo={carregando ? '' : (termo?.conteudo ?? null)}
      carregando={carregando}
      erro={erro}
      fecharAoClicarFora={false}
      aoFechar={() => void auth.logout()}
      rodape={
        <RodapeAcoes
          aoCancelar={() => void auth.logout()}
          rotuloCancelar="Sair"
          acao={{ rotulo: 'Li e aceito', rotuloOcupado: 'Aceitando...', ocupado: aceitando, desabilitado: !termo, aoClicar: () => void aceitar() }}
        />
      }
    />
  );
}
