import { podeVerRota, ROTAS_ADMIN } from '../../../services/router/rotas.constants';

// Discriminado por `desabilitado`: item real (de ROTAS_ADMIN, via
// itensDoGrupo) sempre tem `caminho`; placeholder (escrito à mão abaixo,
// ainda sem tela) só tem `rotulo`. admin-sidebar.tsx narrowa por
// `item.desabilitado` pra saber qual dos dois formatos tem em mãos.
interface ItemMenuAdminReal {
  caminho: string;
  rotulo?: string;
  icone?: string;
  // As permissões que liberam a tela (`Rota.permissoes`); o menu esconde a tela que a conta não consegue usar.
  permissoes?: readonly string[];
  desabilitado?: false;
}

interface ItemMenuAdminPlaceholder {
  rotulo: string;
  desabilitado: true;
}

type ItemMenuAdmin = ItemMenuAdminReal | ItemMenuAdminPlaceholder;

interface GrupoMenuAdmin {
  titulo: string | null;
  divisorApos?: boolean;
  dica?: string;
  itens: ItemMenuAdmin[];
}

function itensDoGrupo(grupoMenu: string | null): ItemMenuAdminReal[] {
  return ROTAS_ADMIN.filter((rota) => rota.grupoMenu === grupoMenu).map((rota) => ({
    caminho: rota.caminho,
    rotulo: rota.rotuloMenu,
    icone: rota.icone,
    permissoes: rota.permissoes,
  }));
}

// Os itens vêm de ROTAS_ADMIN (rotas.constants.ts), não de uma lista à parte. O primeiro grupo (Dashboard) não
// tem título, só o divisor depois dele.
export const GRUPOS_MENU_ADMIN: GrupoMenuAdmin[] = [
  {
    titulo: null,
    divisorApos: true,
    itens: itensDoGrupo(null),
  },
  {
    // Cadastros em torno do usuário e do que ele publica. A chave interna continua 'CADASTROS'; só o rótulo muda.
    titulo: 'GESTÃO DO USUÁRIO',
    itens: itensDoGrupo('CADASTROS'),
  },
  {
    // Os avisos ao usuário (e-mail e sino): o que saiu e para quem (Notificações). O texto de cada aviso (Mensagens) é
    // configuração e mora em Configurações. Logo abaixo de GESTÃO DO USUÁRIO: é a conversa do sistema com a pessoa,
    // quase parte da gestão dela.
    titulo: 'COMUNICAÇÕES',
    itens: itensDoGrupo('COMUNICACOES'),
  },
  {
    // Configurações é um grupo próprio: um item chamado "Configurações" dentro de um grupo TAMBÉM chamado
    // Configurações ficaria esquisito. O item em si é "Parâmetros do Sistema" (ver comentário completo em
    // rotas.constants.ts, onde o grupoMenu 'CONFIGURACOES' é definido); o grupo já nasce com o nome certo para
    // receber mais itens sem precisar renomear.
    titulo: 'Configurações',
    itens: itensDoGrupo('CONFIGURACOES'),
  },
  {
    // Grupo próprio: não é "gestão do usuário" (não é sobre quem é o usuário) nem "moderação" (aquele grupo é a
    // FILA de aprovação/denúncia; isto aqui é só ver o que já existe, mais perto do espírito de "Usuários" do
    // que de "Aprovar Campanhas"). Fica logo antes de MODERAÇÃO: faz sentido navegar "ver campanhas" antes de
    // "moderar campanhas".
    titulo: 'CAMPANHA',
    itens: itensDoGrupo('CAMPANHA'),
  },
  {
    titulo: 'MODERAÇÃO',
    // Aprovar Campanhas, Denúncias e Pedidos de Encerramento (os pedidos de encerramento antecipado).
    itens: itensDoGrupo('MODERACAO'),
  },
  {
    // Filas financeiras: o que o sistema não resolve sozinho no dinheiro (evento de webhook em revisão manual,
    // estorno que desistiu, repasse em erro ou esperando a chave Pix). Vem depois de MODERAÇÃO: é fila de operação,
    // não de conteúdo. As listagens gerais (contribuições, repasses, auditoria financeira) entram aqui quando existirem.
    titulo: 'PAGAMENTOS',
    itens: itensDoGrupo('PAGAMENTOS'),
  },
  // Só para o Campo de Testes. O DEV envolve o grupo inteiro, para nem o título ir para o build de produção.
  ...(import.meta.env.DEV
    ? [
        {
          // Ferramentas para testar pela interface: criar em nome de outros, simular o provedor de pagamento, ver os
          // e-mails. A dica vira um Tooltip ao lado do título (admin-sidebar.tsx).
          titulo: 'CAMPO DE TESTES',
          dica: 'Ferramentas de desenvolvimento e de teste: criar dados em nome de outras contas, simular o provedor de pagamento, a caixa de e-mails e o Guia de Estilo. Nada daqui aparece para o usuário final.',
          itens: itensDoGrupo('CAMPO_TESTES'),
        },
      ]
    : []),
];

// O menu desta conta: só as telas que as permissões dela liberam, e só os grupos que sobram com alguma
// tela. Quem protege os dados continua sendo o banco; aqui é só para não oferecer a tela que viria vazia.
export function gruposMenuDaConta(permissoesDaConta: readonly string[]): GrupoMenuAdmin[] {
  return GRUPOS_MENU_ADMIN.map((grupo) => ({
    ...grupo,
    itens: grupo.itens.filter((item) => item.desabilitado || podeVerRota(item, permissoesDaConta)),
  })).filter((grupo) => grupo.itens.some((item) => !item.desabilitado));
}
