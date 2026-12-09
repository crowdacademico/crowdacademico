import { TIPO_NOTIFICACAO } from '../../27-notificacao/constants/notificacao.constants';
import {
  montarParagrafos,
  montarTitulo,
  primeiroNome,
} from '../../27-notificacao/util/modelo-mensagem.util.build-text';
import type { ConteudoEmail } from './layout-email';

// O texto de cada e-mail vem de modelo_mensagem (o admin edita no painel); aqui fica só o que não é texto: a saudação
// e o botão de cada tipo. Os dados vêm de notificacao.dados, gravados por quem enfileirou (gatilhos de [05-Q], ou o
// Nest no cadastro e na recuperação de senha).
export interface ContextoModelo {
  dados: Record<string, unknown>;
  // Endereço do painel (PAINEL_URL), para os links.
  urlPainel: string;
  // O token do link, já decifrado (só verificação de conta e recuperação de senha).
  segredo: string | null;
}

export interface ModeloEmail {
  titulo: string;
  corpo: string;
}

type Botao = NonNullable<ConteudoEmail['botao']>;

const entrar = ({ urlPainel }: ContextoModelo): Botao => ({
  texto: 'Entrar no CrowdAcadêmico',
  url: `${urlPainel}/login`,
});

// Cada e-mail leva direto ao assunto dele, não à tela de login (quem não estiver logado entra e volta para lá).
const verCampanha = (contexto: ContextoModelo): Botao => {
  const idCampanha = Number(contexto.dados.id_campanha);
  return Number.isInteger(idCampanha) && idCampanha > 0
    ? {
        texto: 'Ver a campanha',
        url: `${contexto.urlPainel}/campanha/${idCampanha}`,
      }
    : entrar(contexto);
};
const abrirEstudio = ({ urlPainel }: ContextoModelo): Botao => ({
  texto: 'Abrir o Estúdio',
  url: `${urlPainel}/estudio-pesquisador`,
});
const verFinanceiro = ({ urlPainel }: ContextoModelo): Botao => ({
  texto: 'Ver o Financeiro',
  url: `${urlPainel}/minha-conta/financeiro`,
});
const verAtividades = ({ urlPainel }: ContextoModelo): Botao => ({
  texto: 'Ver em Minhas atividades',
  url: `${urlPainel}/minha-conta/atividades`,
});

// Botão de cada tipo; sem entrada, o e-mail sai sem botão. null = o tipo exige o link com token e ele não existe mais.
const BOTOES: Partial<
  Record<string, (contexto: ContextoModelo) => Botao | null>
> = {
  [TIPO_NOTIFICACAO.verificacaoEmail]: ({ urlPainel, segredo }) =>
    segredo
      ? {
          texto: 'Confirmar meu e-mail',
          url: `${urlPainel}/verificar-email?token=${encodeURIComponent(segredo)}`,
        }
      : null,
  [TIPO_NOTIFICACAO.recuperacaoSenha]: ({ urlPainel, segredo }) =>
    segredo
      ? {
          texto: 'Criar nova senha',
          url: `${urlPainel}/redefinir-senha?token=${encodeURIComponent(segredo)}`,
        }
      : null,
  [TIPO_NOTIFICACAO.campanhaAprovada]: abrirEstudio,
  [TIPO_NOTIFICACAO.campanhaRejeitada]: abrirEstudio,
  [TIPO_NOTIFICACAO.novaCampanhaPesquisador]: verCampanha,
  [TIPO_NOTIFICACAO.novaAtualizacao]: verCampanha,
  [TIPO_NOTIFICACAO.lembreteFimCampanha]: verCampanha,
  [TIPO_NOTIFICACAO.repassePrevisto]: verFinanceiro,
  [TIPO_NOTIFICACAO.encerramentoAprovado]: abrirEstudio,
  [TIPO_NOTIFICACAO.encerramentoRejeitado]: abrirEstudio,
  [TIPO_NOTIFICACAO.pesquisadorReativado]: abrirEstudio,
  [TIPO_NOTIFICACAO.denunciaProcedente]: verAtividades,
  [TIPO_NOTIFICACAO.moderacaoEncerrouCampanha]: abrirEstudio,
  [TIPO_NOTIFICACAO.apoioConfirmado]: ({ urlPainel }) => ({
    texto: 'Ver meus apoios',
    url: `${urlPainel}/minha-conta/financeiro`,
  }),
};

// null = sem o link que o tipo exige: o worker marca o e-mail como falha não recuperável.
export function montarConteudo(
  tipo: string,
  modelo: ModeloEmail,
  contexto: ContextoModelo,
): ConteudoEmail | null {
  const botao = BOTOES[tipo]?.(contexto);
  if (botao === null) return null;
  const nome = primeiroNome(contexto.dados);
  return {
    assunto: montarTitulo(modelo.titulo, contexto.dados),
    saudacao: nome ? `Olá, ${nome}!` : 'Olá!',
    paragrafos: montarParagrafos(modelo.corpo, contexto.dados),
    botao,
  };
}
