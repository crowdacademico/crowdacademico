import { useState } from 'react';
import { BadgeStatusEncerramento } from '../../components/crud/badge-status-encerramento';
import { CampoFicha, SecaoFicha } from '../../components/crud/ficha-consulta';
import { ModalConfirmacao } from '../../components/crud/modal-confirmacao';
import { ModalFicha } from '../../components/crud/modal-ficha';
import { RodapeAcoes } from '../../components/crud/rodape-acoes';
import { Campo } from '../../components/input/campo';
import { ContadorCaracteres } from '../../components/input/contador-caracteres';
import { useErroToast } from '../../components/layout/toast/use-erro-toast';
import { useToast } from '../../components/layout/toast/use-toast';
import { ROTULO_MODELO_CAMPANHA } from '../../services/12-campanha/constants/status-campanha.constants';
import { solicitacaoEncerramentoApi } from '../../services/20-solicitacao-encerramento/api/solicitacao-encerramento.api';
import { useConfiguracoes } from '../../services/11-configuracoes/hook/use-configuracoes';
import { useEnvio } from '../../services/constant/hook/use-envio';
import { useErrosFormulario } from '../../services/constant/hook/use-erros-formulario';
import { formatarDataHora, formatarMoeda } from '../../services/constant/util/formatacao.util';
import { erroLimiteCaracteres } from '../../services/constant/util/validacao.util';
import type { AuthFetch } from '../../services/3-auth/type/auth.type';
import type { SolicitacaoEncerramentoResponse } from '../../services/20-solicitacao-encerramento/type/solicitacao-encerramento.type';

interface ModalDecidirEncerramentoProps {
  authFetch: AuthFetch;
  pedido: SolicitacaoEncerramentoResponse;
  aoFechar: () => void;
  aoDecidido: () => void;
  // Consultar (olho): só para ler, mesmo com o pedido pendente.
  somenteLeitura?: boolean;
}

// Decidir um pedido de encerramento antecipado (RF-069): o que o pesquisador pediu, com o modelo, o arrecadado e as
// contribuições confirmadas. Aprovar encerra a campanha na hora (pede confirmação com ciência); rejeitar exige justificativa e a
// campanha segue ativa. Pedido já decidido ou cancelado só se consulta.
export function ModalDecidirEncerramento({ authFetch, pedido, aoFechar, aoDecidido, somenteLeitura = false }: ModalDecidirEncerramentoProps) {
  const [justificativa, setJustificativa] = useState('');
  const [confirmandoAprovar, setConfirmandoAprovar] = useState(false);
  const [rejeitando, setRejeitando] = useState(false);
  const { erro, reportarErro, limparErro } = useErroToast({ mostraTexto: true });
  const { mostrar } = useToast();
  const { ocupado, executar } = useEnvio(reportarErro, limparErro);
  const limite = useConfiguracoes().obterNumero('limite_caracteres_justificativa_encerramento', 2000);
  const pendente = pedido.status === 'pendente' && !somenteLeitura;
  // Para onde vai o dinheiro, pela mesma regra do banco (destino_dinheiro_campanha, DOCUMENTACAO_BD.md [05-K-2]).
  const bateuMeta = pedido.valorArrecadado !== null && pedido.metaCampanha !== null && pedido.valorArrecadado >= pedido.metaCampanha;

  const erros = useErrosFormulario(() => ({
    justificativa:
      rejeitando && justificativa.trim() === ''
        ? 'Escreva por que o pedido foi rejeitado.'
        : erroLimiteCaracteres(justificativa, limite, 'A justificativa'),
  }));

  const decidir = async (aprovar: boolean) => {
    setRejeitando(!aprovar);
    if (!aprovar && justificativa.trim() === '') {
      erros.tentarEnviar();
      return;
    }
    await executar(async () => {
      await solicitacaoEncerramentoApi.decidir(authFetch, pedido.idSolicitacao, aprovar, justificativa.trim() || undefined);
      mostrar(aprovar ? 'Pedido aprovado: campanha encerrada.' : 'Pedido rejeitado: a campanha segue ativa.', pedido.tituloCampanha ?? '');
      aoDecidido();
      aoFechar();
    });
    setConfirmandoAprovar(false);
  };

  return (
    <ModalFicha
      titulo={`Pedido de encerramento #${pedido.idSolicitacao}`}
      subtitulo={pedido.tituloCampanha ?? `Campanha #${pedido.idCampanha}`}
      badges={[<BadgeStatusEncerramento key="status" status={pedido.status} />]}
      aoFechar={aoFechar}
      erro={erro}
      rodape={
        <RodapeAcoes
          aoCancelar={aoFechar}
          rotuloCancelar={pendente ? 'Cancelar' : 'Fechar'}
          acao={
            pendente
              ? [
                  { rotulo: 'Rejeitar', perigo: true, ocupado, aoClicar: () => void decidir(false) },
                  { rotulo: 'Aprovar', ocupado, aoClicar: () => setConfirmandoAprovar(true) },
                ]
              : undefined
          }
        />
      }
    >
      <div className="space-y-6">
        <SecaoFicha titulo="O pedido">
          <CampoFicha rotulo="Pesquisador" valor={pedido.nomePesquisador ?? (pedido.idPesquisador === null ? '-' : `#${pedido.idPesquisador}`)} />
          <CampoFicha rotulo="Pedido em" valor={formatarDataHora(pedido.solicitadoEm)} />
          <CampoFicha rotulo="Modelo" valor={pedido.modeloCampanha ? ROTULO_MODELO_CAMPANHA[pedido.modeloCampanha] : '-'} />
          <CampoFicha rotulo="Arrecadado" valor={formatarMoeda(pedido.valorArrecadado)} />
          <CampoFicha rotulo="Contribuições confirmadas" valor={pedido.contribuicoesConfirmadas} />
          <CampoFicha rotulo="Justificativa do pesquisador" valor={pedido.justificativaPesquisador} largura="cheia" />
        </SecaoFicha>

        {pendente ? (
          <SecaoFicha titulo="Decisão" colunas={1}>
            <Campo rotulo="Justificativa (obrigatória para rejeitar)" erro={erros.erroDe('justificativa')}>
              {({ atributos, classeErro }) => (
                <>
                  <textarea
                    {...atributos}
                    rows={3}
                    value={justificativa}
                    onChange={(evento) => setJustificativa(evento.target.value)}
                    className={'input-padrao' + classeErro}
                  />
                  <ContadorCaracteres texto={justificativa} limite={limite} />
                </>
              )}
            </Campo>
            {confirmandoAprovar && (
              <ModalConfirmacao
                titulo="Aprovar e encerrar a campanha?"
                rotuloConfirmar="Aprovar e encerrar"
                rotuloOcupado="Salvando..."
                perigo
                exigirCiencia
                ocupado={ocupado}
                aoConfirmar={() => void decidir(true)}
                aoCancelar={() => setConfirmandoAprovar(false)}
              >
                <p>A campanha para de receber apoio na hora e não dá para desfazer.</p>
                <p>
                  {pedido.modeloCampanha === 'flexivel'
                    ? 'No modelo flexível, o valor arrecadado até aqui vai para o pesquisador.'
                    : bateuMeta
                      ? 'No modelo tudo ou nada, a meta foi atingida: o valor arrecadado vai para o pesquisador.'
                      : 'No modelo tudo ou nada, todo o valor arrecadado volta para os apoiadores.'}
                </p>
              </ModalConfirmacao>
            )}
          </SecaoFicha>
        ) : (
          <SecaoFicha titulo="Decisão">
            <CampoFicha
              rotulo="Decidido por"
              valor={pedido.status === 'aprovado' && pedido.idAdmin === null ? 'O próprio pesquisador (projeto cancelado)' : (pedido.nomeAdmin ?? '-')}
            />
            <CampoFicha rotulo="Em" valor={formatarDataHora(pedido.avaliadoEm)} />
            <CampoFicha rotulo="Justificativa" valor={pedido.justificativaAdmin} largura="cheia" />
          </SecaoFicha>
        )}
      </div>
    </ModalFicha>
  );
}
