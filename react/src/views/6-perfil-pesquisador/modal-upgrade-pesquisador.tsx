import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SecaoFicha } from '../../components/crud/ficha-consulta';
import { CaixaAviso } from '../../components/crud/caixa-aviso';
import { ModalFicha } from '../../components/crud/modal-ficha';
import { BotaoTelaCheia, TextoTermo } from '../../components/crud/modal-termo';
import { RodapeAcoes } from '../../components/crud/rodape-acoes';
import { TabelaLinksAcademicos } from '../../components/crud/tabelas/1-tabela-links-academicos';
import { CampoCpf } from '../../components/input/campo-cpf';
import { useErroToast } from '../../components/layout/toast/use-erro-toast';
import { useToast } from '../../components/layout/toast/use-toast';
import { perfilPesquisadorApi } from '../../services/6-perfil-pesquisador/api/perfil-pesquisador.api';
import { termoUsoApi } from '../../services/5-termo-uso/api/termo-uso.api';
import { linkAcademicoApi } from '../../services/7-link-academico/api/link-academico.api';
import { tipoLinkApi } from '../../services/9-tipo-link/api/tipo-link.api';
import { useConfiguracoes } from '../../services/11-configuracoes/hook/use-configuracoes';
import { useBuscar } from '../../services/constant/hook/use-buscar';
import { CamposVinculoPerfil } from './campos-vinculo-perfil';
import { CamposChavePix } from '../24-conta-recebimento/campos-chave-pix';
import { salvarChavePixDoNovoPesquisador } from '../24-conta-recebimento/salvar-chave-pix';
import type { TipoChavePix } from '../../services/constant/type/enums-do-banco.gerado';
import { LinksAcademicosDoUsuario } from '../7-link-academico/links-academicos-do-usuario';
import { useEnvio } from '../../services/constant/hook/use-envio';
import { useErrosFormulario } from '../../services/constant/hook/use-erros-formulario';
import { Carregando } from '../../components/layout/carregando';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';
import type { PerfilPesquisadorResponse } from '../../services/6-perfil-pesquisador/type/perfil-pesquisador.type';
import type {
  TipoVinculo,
  TituloAcademico,
} from '../../services/6-perfil-pesquisador/constants/status-pesquisador.constants';
import type { TermoUsoResponseActive } from '../../services/5-termo-uso/type/termo-uso.type';
import type { LinkAcademicoRequestCreate, LinkAcademicoResponse } from '../../services/7-link-academico/type/link-academico.type';

interface ModalUpgradePesquisadorProps {
  auth: Pick<UseAuthReturn, 'authFetch' | 'usuario' | 'renovarSessaoAgora' | 'atualizarUsuarioLocal'>;
  // Conta que vai virar pesquisadora: pode ser a própria conta logada OU a de outra pessoa (o cadeado da Bancada do Pesquisador,
  // Bancada do Pesquisador, precisa funcionar em qualquer linha, não só na própria). O Termo de Pesquisador aparece
  // sempre, para qualquer conta: o aceite fica registrado em nome DESTE `idUsuarioAlvo`, nunca de quem está
  // preenchendo a tela.
  idUsuarioAlvo: number;
  // Nome da conta, para o aviso da pontuação dos links acadêmicos.
  nomeAlvo?: string;
  // Botão "Gerar CPF válido": ausente por padrão; só o T1 do Campo de Testes passa isso, nunca um consumidor de verdade.
  gerarCpfDeTeste?: () => string;
  aoFechar: () => void;
  aoConcluido: (perfil: PerfilPesquisadorResponse) => void;
}

type Etapa = 'termo' | 'formulario';

interface FormUpgrade {
  cpf: string;
  tipoVinculo: TipoVinculo;
  vinculoInstitucional: string;
  tituloAcademico: TituloAcademico;
}

const FORM_VAZIO: FormUpgrade = {
  cpf: '',
  tipoVinculo: 'institucional',
  vinculoInstitucional: '',
  tituloAcademico: 'mestre',
};

// Upgrade de perfil de pesquisador (cadeado da Bancada do Pesquisador, mas pensado para qualquer tela
// futura que precise do mesmo botão). 2 etapas, SEMPRE do zero: de propósito SEM nenhum estado "já aceitei
// antes"/"upgrade em progresso" persistido em lugar nenhum (nem localStorage, nem backend): a etapa 1 (termo) é
// só estado local deste componente, NENHUMA requisição grava aceite até a etapa 2 ser enviada de verdade. Se a
// pessoa fechar o navegador no meio (depois de aceitar o termo, ou no meio do formulário), absolutamente nada
// foi gravado; na próxima vez que clicar no cadeado, começa do zero, no termo de novo. Não existe estado
// parcial para destravar, porque não existe estado parcial gravado em lugar nenhum.
//
// SEMPRE a própria conta OU a de outra pessoa: o Termo de Pesquisador da etapa 1 aparece nos dois casos; quando
// `idUsuarioAlvo` é outra pessoa, quem está fisicamente clicando é o administrador, mas o aceite é gravado em
// nome do ALVO (mesma função SECURITY DEFINER `registrar_aceite_termo`, que aceita qualquer id_usuario, não só
// o da sessão atual). Por baixo, chama `criar` (self) quando o alvo é a própria conta logada, ou
// `criarParaOutro` (mesmo endpoint que o card "Criar Perfil Pesquisador" de ModalAlterarUsuario usa) quando é
// outra: o Nest decide o que gravar a partir do `aceiteTermos` vindo `true` daqui.
export function ModalUpgradePesquisador({
  auth,
  idUsuarioAlvo,
  nomeAlvo,
  gerarCpfDeTeste,
  aoFechar,
  aoConcluido,
}: ModalUpgradePesquisadorProps) {
  const { mostrar } = useToast();
  const { erro, reportarErro, limparErro, errosCampo, limparErroCampo } = useErroToast({ mostraTexto: true });
  const { ocupado: enviando, executar: executarEnviando } = useEnvio(reportarErro, limparErro);
  const [etapa, setEtapa] = useState<Etapa>('termo');
  const [termo, setTermo] = useState<TermoUsoResponseActive | null>(null);
  const [termoTelaCheia, setTermoTelaCheia] = useState(false);
  const [carregandoTermo, setCarregandoTermo] = useState(true);
  const [termoIndisponivel, setTermoIndisponivel] = useState(false);
  const [aceitou, setAceitou] = useState(false);
  const [form, setForm] = useState<FormUpgrade>(FORM_VAZIO);
  // Depois de criar o perfil, mantém os dados travados e permite revisar os links que não foram salvos.
  const [perfilCriado, setPerfilCriado] = useState(false);
  const [linksPendentes, setLinksPendentes] = useState<LinkAcademicoResponse[]>([]);
  // Chave Pix opcional (16-11-2026): só quando a pessoa vira pesquisadora na própria conta. O admin criando o perfil de
  // outra pessoa não informa chave: a chave é sempre de quem está logado (POST /conta-recebimento).
  const [tipoChavePix, setTipoChavePix] = useState<TipoChavePix>('cpf');
  const [chavePix, setChavePix] = useState('');
  const proximoIdRascunho = useRef(-1);
  const limiteLinks = useConfiguracoes().obterNumero('limite_links_academicos_perfil', 5);
  const { dado: tiposLink } = useBuscar(() => tipoLinkApi.listar(auth.authFetch, { escopo: 'perfil' }), []);
  // Botões sempre clicáveis: clicando com algo faltando, o erro aparece no lugar certo (a caixa do aceite, o CPF, a
  // instituição). Só "Aceitar" sem Termo publicado continua travado, com a explicação no corpo.
  const aceite = useErrosFormulario(() => ({ aceite: !aceitou && 'Marque a caixa para aceitar o Termo e continuar.' }));
  const { erroDe, tentarEnviar } = useErrosFormulario(() => ({
    cpf: form.cpf.trim() === '' && 'Informe o CPF.',
    vinculoInstitucional:
      form.tipoVinculo === 'institucional' && form.vinculoInstitucional.trim() === '' && 'Informe a instituição.',
  }));

  useEffect(() => {
    termoUsoApi
      .buscarAtivo('upgrade_pesquisador')
      .then(setTermo)
      // 404 = admin ainda não publicou/tornou vigente nenhuma versão deste
      // tipo - estado real, tratado sem quebrar (bloqueia "Aceitar", não
      // deixa a pessoa avançar sem termo nenhum pra aceitar).
      .catch(() => setTermoIndisponivel(true))
      .finally(() => setCarregandoTermo(false));
  }, []);

  const ehContaPropria = idUsuarioAlvo === auth.usuario?.idUsuario;

  const salvarLinksPendentes = async () => {
    for (const link of linksPendentes) {
      const dados: LinkAcademicoRequestCreate = {
        idTipoLink: link.idTipoLink,
        url: link.url,
        ...(link.rotulo ? { rotulo: link.rotulo } : {}),
      };
      if (ehContaPropria) {
        await linkAcademicoApi.criar(auth.authFetch, dados);
      } else {
        await linkAcademicoApi.criarParaOutro(auth.authFetch, idUsuarioAlvo, dados);
      }
      setLinksPendentes((atuais) => atuais.filter((pendente) => pendente.idLinkAcademico !== link.idLinkAcademico));
    }
  };

  const aoEnviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (perfilCriado) {
      await executarEnviando(salvarLinksPendentes);
      return;
    }
    if (!tentarEnviar()) return;
    await executarEnviando(async () => {
      const dadosPerfil = {
        cpf: form.cpf,
        tipoVinculo: form.tipoVinculo,
        vinculoInstitucional:
          form.tipoVinculo === 'institucional' ? form.vinculoInstitucional : undefined,
        tituloAcademico: form.tituloAcademico,
      };
      const perfilCriado = ehContaPropria
        ? await perfilPesquisadorApi.criar(auth.authFetch, {
            ...dadosPerfil,
            aceiteTermos: true,
          })
        : await perfilPesquisadorApi.criarParaOutro(auth.authFetch, idUsuarioAlvo, {
            ...dadosPerfil,
            aceiteTermos: true,
          });
      // A sessão guarda a conta do momento do login (ehPesquisador, papéis): sem renovar, as outras telas continuariam
      // tratando a própria conta como não pesquisadora até a próxima renovação. Se a renovação falhar, corrige ao menos
      // o ehPesquisador local; a renovação seguinte traz o resto.
      if (ehContaPropria) {
        await auth.renovarSessaoAgora().catch(() => {
          auth.atualizarUsuarioLocal((atual) => (atual ? { ...atual, ehPesquisador: true } : atual));
        });
        await salvarChavePixDoNovoPesquisador(auth.authFetch, tipoChavePix, chavePix, mostrar);
      }
      aoConcluido(perfilCriado);
      if (linksPendentes.length > 0) {
        mostrar('Perfil de pesquisador criado.', 'Salvando os links acadêmicos informados.');
        try {
          await salvarLinksPendentes();
        } finally {
          setPerfilCriado(true);
        }
      } else {
        setPerfilCriado(true);
        mostrar('Perfil de pesquisador criado com sucesso.', 'Agora já dá para adicionar os links acadêmicos.');
      }
    });
  };

  return (
    <ModalFicha
      variasTelas
      titulo={
        etapa === 'termo'
          ? 'Upgrade de Perfil - Termo de Pesquisador'
          : 'Upgrade de Perfil - Dados de Pesquisador'
      }
      aoFechar={aoFechar}
      // Na etapa do termo, o mesmo texto e o mesmo "Tela cheia" do termo do Criar conta.
      acoesCabecalho={etapa === 'termo' && termo && <BotaoTelaCheia aoClicar={() => setTermoTelaCheia(true)} />}
      rodape={
        etapa === 'termo' ? (
          <RodapeAcoes
            aoCancelar={aoFechar}
            acao={{
              rotulo: 'Aceitar',
              desabilitado: carregandoTermo || termoIndisponivel,
              aoClicar: () => {
                if (aceite.tentarEnviar()) setEtapa('formulario');
              },
            }}
          />
        ) : perfilCriado ? (
          linksPendentes.length > 0 ? (
            <RodapeAcoes
              aoCancelar={aoFechar}
              rotuloCancelar="Fechar"
              acao={{
                rotulo: 'Tentar salvar links',
                rotuloOcupado: 'Salvando...',
                ocupado: enviando,
                formulario: 'form-upgrade-pesquisador',
              }}
            />
          ) : (
            <RodapeAcoes aoCancelar={aoFechar} rotuloCancelar="Concluir" />
          )
        ) : (
          <RodapeAcoes
            aoCancelar={aoFechar}
            acao={{
              rotulo: 'Salvar',
              rotuloOcupado: 'Salvando...',
              ocupado: enviando,
              formulario: 'form-upgrade-pesquisador',
            }}
          />
        )
      }
      erro={erro}
    >
      {etapa === 'termo' ? (
        carregandoTermo ? (
          <Carregando className="text-center py-6" />
        ) : termoIndisponivel || !termo ? (
          <p className="paragrafo texto-erro text-center py-6">
            O Termo de Pesquisador ainda não foi publicado. Peça a um administrador para
            publicar e tornar vigente em Regras do Negócio.
          </p>
        ) : (
          <>
            <TextoTermo
              titulo={`Termo de Pesquisador - versão ${termo.versao}`}
              conteudo={termo.conteudo}
              telaCheia={termoTelaCheia}
              aoSairTelaCheia={() => setTermoTelaCheia(false)}
            />
            <label className="paragrafo enfase flex items-center gap-2 texto-padrao mt-4">
              <input
                type="checkbox"
                checked={aceitou}
                onChange={(evento) => setAceitou(evento.target.checked)}
                aria-invalid={Boolean(aceite.erroDe('aceite'))}
              />
              Li e aceito o Termo de Pesquisador acima.
            </label>
            {aceite.erroDe('aceite') && (
              <p className="legenda enfase erro-campo">{aceite.erroDe('aceite')}</p>
            )}
          </>
        )
      ) : (
        <div className="space-y-6">
          <form id="form-upgrade-pesquisador" onSubmit={(evento) => void aoEnviar(evento)} noValidate>
            {!perfilCriado && (
              <fieldset>
                <SecaoFicha titulo="Criar Perfil Pesquisador">
                  <CampoCpf
                    valor={form.cpf}
                    erro={erroDe('cpf') ?? errosCampo.cpf}
                    onChange={(cpf) => {
                      setForm({ ...form, cpf });
                      limparErroCampo('cpf');
                    }}
                    gerarCpfDeTeste={gerarCpfDeTeste}
                  />

                  <CamposVinculoPerfil
                    tipoVinculo={form.tipoVinculo}
                    vinculoInstitucional={form.vinculoInstitucional}
                    tituloAcademico={form.tituloAcademico}
                    rotuloVinculoInstitucional="Instituição"
                    aoAlterarTipoVinculo={(tipo) => setForm({ ...form, tipoVinculo: tipo })}
                    aoAlterarVinculoInstitucional={(valor) => setForm({ ...form, vinculoInstitucional: valor })}
                    aoAlterarTituloAcademico={(titulo) => setForm({ ...form, tituloAcademico: titulo })}
                    erroVinculoInstitucional={erroDe('vinculoInstitucional') ?? errosCampo.vinculoInstitucional}
                  />
                  {ehContaPropria && (
                    <CamposChavePix
                      tipoChave={tipoChavePix}
                      aoAlterarTipo={setTipoChavePix}
                      chave={chavePix}
                      aoAlterarChave={setChavePix}
                      opcional
                    />
                  )}
                </SecaoFicha>
              </fieldset>
            )}
          </form>
          {/* Fora do <form>: Enter numa caixa da tabela não pode enviar o perfil de novo. */}
          {!perfilCriado && (
            <div className="space-y-3">
              <h3 className="titulo-bloco titulo-bloco--linha">
                Links acadêmicos ({linksPendentes.length} de {limiteLinks})
              </h3>
              <p className="paragrafo">
                Opcional. Você pode informar até {limiteLinks} links; os domínios são validados ao salvar.
              </p>
              <TabelaLinksAcademicos
                links={linksPendentes}
                tiposLink={tiposLink ?? []}
                edicao={{
                  podeAdicionar: linksPendentes.length < limiteLinks && !enviando,
                  aoAdicionar: async (dados) => {
                    if (enviando) return false;
                    setLinksPendentes((atuais) => [
                      ...atuais,
                      {
                        idLinkAcademico: proximoIdRascunho.current--,
                        idTipoLink: dados.idTipoLink,
                        url: dados.url,
                        rotulo: dados.rotulo || null,
                      },
                    ]);
                    return true;
                  },
                  aoSalvar: async (link, dados) => {
                    if (enviando) return false;
                    setLinksPendentes((atuais) =>
                      atuais.map((pendente) =>
                        pendente.idLinkAcademico === link.idLinkAcademico
                          ? { ...pendente, url: dados.url, rotulo: dados.rotulo || null }
                          : pendente,
                      ),
                    );
                    return true;
                  },
                  aoExcluir: (link) => {
                    if (!enviando) {
                      setLinksPendentes((atuais) => atuais.filter((pendente) => pendente.idLinkAcademico !== link.idLinkAcademico));
                    }
                  },
                }}
              />
            </div>
          )}
          {perfilCriado && (
            <LinksAcademicosDoUsuario
              auth={auth}
              idUsuario={idUsuarioAlvo}
              nomeUsuario={nomeAlvo}
              contaPropria={ehContaPropria}
            />
          )}
          {perfilCriado && linksPendentes.length > 0 && (
            <div className="space-y-3">
              <CaixaAviso titulo="Alguns links ainda não foram salvos. Corrija a URL ou tente novamente antes de concluir." />
              <TabelaLinksAcademicos
                links={linksPendentes}
                tiposLink={tiposLink ?? []}
                edicao={{
                  podeAdicionar: false,
                  aoAdicionar: async () => false,
                  aoSalvar: async (link, dados) => {
                    if (enviando) return false;
                    setLinksPendentes((atuais) =>
                      atuais.map((pendente) =>
                        pendente.idLinkAcademico === link.idLinkAcademico
                          ? { ...pendente, url: dados.url, rotulo: dados.rotulo || null }
                          : pendente,
                      ),
                    );
                    return true;
                  },
                  aoExcluir: (link) => {
                    if (!enviando) {
                      setLinksPendentes((atuais) => atuais.filter((pendente) => pendente.idLinkAcademico !== link.idLinkAcademico));
                    }
                  },
                }}
              />
            </div>
          )}
        </div>
      )}
    </ModalFicha>
  );
}
