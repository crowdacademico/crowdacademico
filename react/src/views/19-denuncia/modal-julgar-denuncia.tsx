import { useState } from 'react';
import { BadgeStatusDenuncia } from '../../components/crud/badge-status-denuncia';
import { CaixaAviso } from '../../components/crud/caixa-aviso';
import { CampoFicha, SecaoFicha } from '../../components/crud/ficha-consulta';
import { ModalConfirmacao } from '../../components/crud/modal-confirmacao';
import { ModalFicha } from '../../components/crud/modal-ficha';
import { RodapeAcoes } from '../../components/crud/rodape-acoes';
import { Campo } from '../../components/input/campo';
import { ContadorCaracteres } from '../../components/input/contador-caracteres';
import { useErroToast } from '../../components/layout/toast/use-erro-toast';
import { useToast } from '../../components/layout/toast/use-toast';
import { denunciaApi } from '../../services/19-denuncia/api/denuncia.api';
import {
  CLASSE_BADGE_STATUS_CONTESTACAO,
  ORDEM_STATUS_DENUNCIA,
  ROTULO_STATUS_CONTESTACAO,
  ROTULO_STATUS_DENUNCIA,
  STATUS_DENUNCIA_DECIDIDA,
  situacaoDenuncia,
} from '../../services/19-denuncia/constants/status-denuncia.constants';
import { useConfiguracoes } from '../../services/11-configuracoes/hook/use-configuracoes';
import { useEnvio } from '../../services/constant/hook/use-envio';
import { useErrosFormulario } from '../../services/constant/hook/use-erros-formulario';
import { formatarDataHora } from '../../services/constant/util/formatacao.util';
import { erroLimiteCaracteres } from '../../services/constant/util/validacao.util';
import type { AuthFetch } from '../../services/3-auth/type/auth.type';
import type { DenunciaResponse, StatusDenuncia } from '../../services/19-denuncia/type/denuncia.type';

interface ModalJulgarDenunciaProps {
  authFetch: AuthFetch;
  denuncia: DenunciaResponse;
  aoFechar: () => void;
  aoJulgada: () => void;
  // Consultar (olho): a mesma ficha, só para ler, sem decidir.
  somenteLeitura?: boolean;
  // Quem está logado: quem julgou não decide a contestação contra a própria decisão (o banco recusa com 92036).
  idUsuarioAtual?: number | null;
}

// Julgar denúncia (RF-115): procedente e improcedente pedem justificativa; procedente contra campanha ativa pode
// encerrá-la (RF-118). Com contestação pendente (RF-034), a decisão é sobre ela.
export function ModalJulgarDenuncia({
  authFetch,
  denuncia,
  aoFechar,
  aoJulgada,
  somenteLeitura = false,
  idUsuarioAtual = null,
}: ModalJulgarDenunciaProps) {
  const [status, setStatus] = useState<StatusDenuncia>(denuncia.status);
  const [justificativa, setJustificativa] = useState(denuncia.justificativaModeracao ?? '');
  const [confirmandoEncerrar, setConfirmandoEncerrar] = useState(false);
  // Encerramento por moderação esperando o OK na janelinha de confirmação.
  const [janelaEncerrar, setJanelaEncerrar] = useState(false);
  const [justificativaContestacao, setJustificativaContestacao] = useState('');
  // Decisão da contestação esperando o OK na janelinha de confirmação: true = aceitar, false = recusar.
  const [confirmandoContestacao, setConfirmandoContestacao] = useState<boolean | null>(null);
  const contestacaoPendente = denuncia.contestacaoStatus === 'pendente';
  // Decidida a contestação, a situação não muda mais (RF-115, o banco recusa com 91056): a denúncia só se lê.
  const contestacaoDecidida = denuncia.contestacaoStatus === 'aceita' || denuncia.contestacaoStatus === 'recusada';
  // O recurso é revisto por outra pessoa, nunca por quem decidiu: para quem julgou, a contestação pendente só se lê.
  const julgueiEu = contestacaoPendente && idUsuarioAtual !== null && denuncia.idJulgador === idUsuarioAtual;
  const leitura = somenteLeitura || contestacaoDecidida || julgueiEu;
  const { erro, reportarErro, limparErro } = useErroToast({ mostraTexto: true });
  const { mostrar } = useToast();
  const { ocupado, executar } = useEnvio(reportarErro, limparErro);
  const { obterNumero } = useConfiguracoes();
  const limite = obterNumero('limite_caracteres_justificativa_denuncia', 1000);
  const limiteContestacao = obterNumero('limite_caracteres_contestacao', 5000);
  const podeEncerrarCampanha = denuncia.idCampanhaAlvo !== null && denuncia.statusCampanha === 'ativo';
  // Denúncia já julgada: a moderação pode mudar a decisão ou reabrir (o admin decide), mas vê o efeito antes e diz o
  // porquê, que o log guarda junto de quem mudou.
  const julgadaAntes = denuncia.status !== 'pendente';
  const mudandoDecisao = julgadaAntes && status !== denuncia.status;
  const reabrindo = julgadaAntes && status === 'pendente';
  const enviaJustificativa = STATUS_DENUNCIA_DECIDIDA.has(status) || reabrindo;
  const pedeJustificativa = enviaJustificativa || confirmandoEncerrar;

  const erros = useErrosFormulario(() => ({
    justificativaContestacao:
      contestacaoPendente &&
      (justificativaContestacao.trim() === ''
        ? 'Escreva a justificativa da decisão.'
        : erroLimiteCaracteres(justificativaContestacao, limiteContestacao, 'A justificativa')),
    justificativa:
      !contestacaoPendente && pedeJustificativa && justificativa.trim() === ''
        ? reabrindo
          ? 'Escreva por que a denúncia está sendo reaberta.'
          : 'Escreva por que a denúncia foi decidida assim.'
        : erroLimiteCaracteres(justificativa, limite, 'A justificativa'),
  }));

  const salvar = async () => {
    if (!erros.tentarEnviar()) return;
    await executar(async () => {
      await denunciaApi.julgar(
        authFetch,
        denuncia.idDenuncia,
        status,
        enviaJustificativa ? justificativa.trim() : undefined,
      );
      mostrar('Denúncia atualizada.', ROTULO_STATUS_DENUNCIA[status]);
      aoJulgada();
      aoFechar();
    });
  };

  const decidirContestacao = async (aceitar: boolean) => {
    if (!erros.tentarEnviar()) return;
    await executar(async () => {
      await denunciaApi.decidirContestacao(authFetch, denuncia.idDenuncia, aceitar, justificativaContestacao.trim());
      mostrar(
        aceitar ? 'Contestação aceita.' : 'Contestação recusada.',
        aceitar ? 'A denúncia ficou improcedente e a pontuação do pesquisador foi recalculada.' : 'A denúncia continua procedente.',
      );
      aoJulgada();
      aoFechar();
    });
    setConfirmandoContestacao(null);
  };

  // Confere a justificativa antes de abrir a confirmação: o erro aparece no campo, não na janelinha.
  const pedirConfirmacaoContestacao = (aceitar: boolean) => {
    if (erros.tentarEnviar()) setConfirmandoContestacao(aceitar);
  };

  const encerrarCampanha = async () => {
    if (!erros.tentarEnviar()) return;
    await executar(async () => {
      await denunciaApi.encerrarCampanha(authFetch, denuncia.idDenuncia, justificativa.trim());
      mostrar('Campanha encerrada por moderação.', 'A denúncia ficou resolvida e a campanha saiu da página pública.');
      aoJulgada();
      aoFechar();
    });
    setJanelaEncerrar(false);
  };

  // Confere a justificativa antes de abrir a janelinha: o erro aparece no campo.
  const pedirConfirmacaoEncerrar = () => {
    if (erros.tentarEnviar()) setJanelaEncerrar(true);
  };

  return (
    <>
      <ModalFicha
        titulo={`Denúncia #${denuncia.idDenuncia}`}
        badges={[<BadgeStatusDenuncia key="status" status={situacaoDenuncia(denuncia)} />]}
        aoFechar={aoFechar}
        erro={erro}
        rodape={
          leitura ? (
            <RodapeAcoes aoCancelar={aoFechar} rotuloCancelar="Fechar" />
          ) : (
            <RodapeAcoes
              aoCancelar={aoFechar}
              acao={
                contestacaoPendente
                  ? [
                      { rotulo: 'Recusar contestação', perigo: true, aoClicar: () => pedirConfirmacaoContestacao(false) },
                      { rotulo: 'Aceitar contestação', aoClicar: () => pedirConfirmacaoContestacao(true) },
                    ]
                  : confirmandoEncerrar
                  ? { rotulo: 'Encerrar campanha', perigo: true, aoClicar: pedirConfirmacaoEncerrar }
                  : { rotulo: 'Salvar decisão', rotuloOcupado: 'Salvando...', ocupado, aoClicar: () => void salvar() }
              }
            />
          )
        }
      >
        <div className="space-y-6">
          {contestacaoDecidida && !somenteLeitura && (
            <CaixaAviso icone="fa-lock" titulo="Contestação já decidida">
              A situação desta denúncia não muda mais: a decisão da contestação é a última palavra.
            </CaixaAviso>
          )}
          {julgueiEu && !somenteLeitura && (
            <CaixaAviso icone="fa-scale-balanced" titulo="Você julgou esta denúncia">
              A contestação é decidida por outra pessoa da moderação.
            </CaixaAviso>
          )}
          <SecaoFicha titulo="Denunciado" destaque>
            <CampoFicha rotulo="Motivo" valor={denuncia.motivo} largura="cheia" />
            {denuncia.idCampanhaAlvo !== null && (
              <>
                <CampoFicha rotulo="ID da campanha" valor={denuncia.idCampanhaAlvo} />
                <CampoFicha rotulo="Campanha denunciada" valor={denuncia.tituloCampanha} />
              </>
            )}
            {denuncia.idPesquisadorAlvo !== null && (
              <>
                <CampoFicha rotulo="ID do pesquisador" valor={denuncia.idPesquisadorAlvo} />
                <CampoFicha rotulo="Pesquisador denunciado" valor={denuncia.nomePesquisadorAlvo} />
              </>
            )}
            <CampoFicha rotulo="Detalhes adicionais" valor={denuncia.relato} largura="cheia" />
          </SecaoFicha>

          {denuncia.idComentario !== null || denuncia.comentarioConteudo !== null ? (
            <SecaoFicha titulo="Comentário denunciado" destaque>
              <CampoFicha rotulo="Texto (como estava na denúncia)" valor={denuncia.comentarioConteudo} largura="cheia" />
              <CampoFicha rotulo="ID da campanha do comentário" valor={denuncia.comentarioIdCampanha} />
              <CampoFicha rotulo="Estava endossado" valor={denuncia.comentarioEndossado ? 'Sim' : 'Não'} />
              <p className="legenda col-span-full">
                Julgar procedente tira o comentário do ar e o endosso dele.
                {denuncia.comentarioEndossado &&
                  ' O autor da campanha endossou este comentário: se o endosso também foi abusivo, denuncie a campanha pela página dela (a denúncia segue o fluxo normal, com direito de contestação).'}
              </p>
            </SecaoFicha>
          ) : null}

          <SecaoFicha titulo="Denunciante" destaque>
            <CampoFicha rotulo="ID do denunciante" valor={denuncia.idUsuario} />
            <CampoFicha rotulo="Denunciante" valor={denuncia.nomeDenunciante} />
            <CampoFicha rotulo="E-mail" valor={denuncia.emailDenunciante} />
            <CampoFicha rotulo="Data" valor={formatarDataHora(denuncia.criadoEm)} />
          </SecaoFicha>

          {/* A decisão já tomada vem antes da contestação, que é contra ela; aparece também ao decidir a contestação. */}
          {(leitura || contestacaoPendente) && (
            <SecaoFicha titulo="Decisão" destaque>
              {STATUS_DENUNCIA_DECIDIDA.has(denuncia.status) && (
                <>
                  <CampoFicha rotulo="ID de quem julgou" valor={denuncia.idJulgador} />
                  <CampoFicha rotulo="Quem julgou" valor={denuncia.nomeJulgador ?? 'Não registrado'} />
                </>
              )}
              <CampoFicha rotulo="Situação" valor={<BadgeStatusDenuncia status={denuncia.status} />} />
              {STATUS_DENUNCIA_DECIDIDA.has(denuncia.status) && (
                <CampoFicha rotulo="Data" valor={formatarDataHora(denuncia.julgadoEm)} />
              )}
              {denuncia.justificativaModeracao && (
                <CampoFicha rotulo="Justificativa da moderação" valor={denuncia.justificativaModeracao} largura="cheia" />
              )}
            </SecaoFicha>
          )}

          {denuncia.contestacao !== null && denuncia.contestacaoStatus !== null && (
            <SecaoFicha titulo="Contestação do pesquisador" destaque>
              {denuncia.contestacaoStatus !== 'pendente' && (
                <>
                  <CampoFicha rotulo="ID de quem julgou" valor={denuncia.idJulgadorContestacao} />
                  <CampoFicha rotulo="Quem julgou" valor={denuncia.nomeJulgadorContestacao ?? 'Não registrado'} />
                </>
              )}
              <CampoFicha
                rotulo="Situação"
                valor={
                  <span className={'badge ' + CLASSE_BADGE_STATUS_CONTESTACAO[denuncia.contestacaoStatus]}>
                    {ROTULO_STATUS_CONTESTACAO[denuncia.contestacaoStatus]}
                  </span>
                }
              />
              <CampoFicha rotulo="Data" valor={formatarDataHora(denuncia.contestadaEm)} />
              <CampoFicha rotulo="Por que é injusta" valor={denuncia.contestacao} largura="cheia" />
              {denuncia.justificativaContestacao && (
                <CampoFicha rotulo="Justificativa da decisão" valor={denuncia.justificativaContestacao} largura="cheia" />
              )}
            </SecaoFicha>
          )}

          {leitura ? null : contestacaoPendente ? (
            <SecaoFicha titulo="Decidir a contestação" colunas={1} destaque>
              <CaixaAviso titulo="O que cada decisão faz">
                Aceitar torna esta denúncia improcedente, e a pontuação do pesquisador se recalcula sozinha. Uma campanha
                encerrada por moderação continua encerrada. Recusar mantém a denúncia procedente.
              </CaixaAviso>
              <Campo rotulo="Justificativa da decisão" erro={erros.erroDe('justificativaContestacao')}>
                {({ atributos, classeErro }) => (
                  <>
                    <textarea
                      {...atributos}
                      rows={4}
                      value={justificativaContestacao}
                      onChange={(evento) => setJustificativaContestacao(evento.target.value)}
                      className={'input-padrao' + classeErro}
                    />
                    <ContadorCaracteres texto={justificativaContestacao} limite={limiteContestacao} />
                  </>
                )}
              </Campo>
            </SecaoFicha>
          ) : (
            <SecaoFicha titulo="Decisão" colunas={1} destaque>
              {!confirmandoEncerrar && (
                <Campo rotulo="Situação">
                  {({ atributos }) => (
                    <select
                      {...atributos}
                      value={status}
                      onChange={(evento) => {
                        const novo = evento.target.value as StatusDenuncia;
                        setStatus(novo);
                        // Decisão nova pede um porquê novo: a justificativa antiga só volta se a situação voltar.
                        setJustificativa(novo === denuncia.status ? (denuncia.justificativaModeracao ?? '') : '');
                      }}
                      className="input-padrao"
                    >
                      {ORDEM_STATUS_DENUNCIA.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {opcao === 'resolvida' ? 'Resolvida (procedente)' : ROTULO_STATUS_DENUNCIA[opcao]}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
              )}
              {mudandoDecisao && (
                <CaixaAviso icone="fa-triangle-exclamation" titulo={reabrindo ? 'Reabrir uma denúncia já julgada' : 'Mudar uma decisão já tomada'}>
                  A pontuação do pesquisador será recalculada. O histórico de alterações guarda quem mudou e o porquê.
                </CaixaAviso>
              )}
              {pedeJustificativa && (
                <Campo
                  rotulo={
                    confirmandoEncerrar
                      ? 'Por que a campanha está sendo encerrada'
                      : reabrindo
                        ? 'Por que a denúncia está sendo reaberta'
                        : 'Justificativa da decisão'
                  }
                  erro={erros.erroDe('justificativa')}
                >
                  {({ atributos, classeErro }) => (
                    <>
                      <textarea
                        {...atributos}
                        rows={4}
                        value={justificativa}
                        onChange={(evento) => setJustificativa(evento.target.value)}
                        className={'input-padrao' + classeErro}
                      />
                      <ContadorCaracteres texto={justificativa} limite={limite} />
                    </>
                  )}
                </Campo>
              )}
              {podeEncerrarCampanha &&
                (confirmandoEncerrar ? (
                  <CaixaAviso tom="erro" icone="fa-triangle-exclamation" titulo="Encerrar a campanha por moderação">
                    Escreva por que a campanha está sendo encerrada e clique em Encerrar campanha, no rodapé.{' '}
                    <button type="button" className="link-texto" onClick={() => setConfirmandoEncerrar(false)}>
                      Voltar
                    </button>
                  </CaixaAviso>
                ) : (
                  <div>
                    <button type="button" className="btn btn-danger" onClick={() => setConfirmandoEncerrar(true)}>
                      <i className="fa-solid fa-ban" aria-hidden="true"></i> Procedente: encerrar a campanha
                    </button>
                  </div>
                ))}
            </SecaoFicha>
          )}
        </div>
      </ModalFicha>
      {janelaEncerrar && (
        <ModalConfirmacao
          titulo="Encerrar a campanha por moderação?"
          rotuloConfirmar="Encerrar campanha"
          rotuloOcupado="Encerrando..."
          perigo
          exigirCiencia
          ocupado={ocupado}
          aoConfirmar={() => void encerrarCampanha()}
          aoCancelar={() => setJanelaEncerrar(false)}
        >
          <p>A denúncia fica resolvida e a campanha sai da página pública na hora: não recebe mais apoio, e os comentários e endossos deixam de aparecer.</p>
          <p>Não dá para desfazer pela tela.</p>
        </ModalConfirmacao>
      )}
      {confirmandoContestacao !== null && (
        <ModalConfirmacao
          titulo={confirmandoContestacao ? 'Aceitar a contestação?' : 'Recusar a contestação?'}
          rotuloConfirmar={confirmandoContestacao ? 'Aceitar contestação' : 'Recusar contestação'}
          rotuloOcupado="Enviando..."
          perigo={!confirmandoContestacao}
          exigirCiencia
          ocupado={ocupado}
          aoConfirmar={() => void decidirContestacao(confirmandoContestacao)}
          aoCancelar={() => setConfirmandoContestacao(null)}
        >
          {confirmandoContestacao ? (
            <p>A denúncia passa a improcedente e a pontuação do pesquisador é recalculada na hora. Uma campanha encerrada por moderação continua encerrada.</p>
          ) : (
            <p>A denúncia continua procedente e segue pesando na pontuação do pesquisador. Esta denúncia não pode ser contestada de novo.</p>
          )}
          <p>O pesquisador vê o resultado, com a sua justificativa, na Minha Conta.</p>
        </ModalConfirmacao>
      )}
    </>
  );
}
