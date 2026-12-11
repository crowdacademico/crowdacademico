import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { esquecerEscolhaGoogle } from '../util/google-identity.util';
import { API_BASE_URL } from '../../constant/constants/api.constants';
import * as authApi from '../api/auth.api';
import type {
  AuthFetch,
  AuthResponseLogin,
  AuthResponseRegister,
  AuthResponseScheduledDeletion,
} from '../type/auth.type';
import type { UsuarioResponse } from '../../1-usuario/type/usuario.type';
import { acompanharRequisicao } from '../../../components/layout/barra-carregamento/atividade-rede';
import { ErroHttp } from '../../constant/api/http.util';

// Prazo de carência da exclusão de conta: a senha (ou o Google) conferiu, mas a própria pessoa tinha
// excluído a conta e ainda está no prazo. Não abre sessão: a tela de login pega este erro e mostra o modal com a data
// e o botão "Reativar minha conta", que repete o login com `reativar`. Em qualquer outra tela (o botão do Google no
// cadastro), a mensagem explica o caminho.
export class ErroContaExclusaoAgendada extends Error {
  exclusaoDefinitivaEm: string;

  constructor(exclusaoDefinitivaEm: string) {
    super('Sua conta está marcada para exclusão. Entre pela tela de login para reativá-la.');
    this.name = 'ErroContaExclusaoAgendada';
    this.exclusaoDefinitivaEm = exclusaoDefinitivaEm;
  }
}

function sessaoOuExclusaoAgendada(resultado: AuthResponseLogin | AuthResponseScheduledDeletion): AuthResponseLogin {
  if ('exclusaoAgendada' in resultado) {
    throw new ErroContaExclusaoAgendada(resultado.exclusaoDefinitivaEm);
  }
  return resultado;
}

const CHAVE_REFRESH_TOKEN = 'crowdacademico.refreshToken';

// "Manter conectado": marcado guarda a renovação no localStorage; desmarcado, no sessionStorage, que o navegador
// apaga ao fechar (computador compartilhado). Storage bloqueado não derruba o login (try/catch).
function gaveta(manter: boolean): Storage {
  return manter ? localStorage : sessionStorage;
}
function lerTokenSalvo(): { token: string | null; manter: boolean } {
  try {
    const duradouro = localStorage.getItem(CHAVE_REFRESH_TOKEN);
    if (duradouro) return { token: duradouro, manter: true };
    return { token: sessionStorage.getItem(CHAVE_REFRESH_TOKEN), manter: false };
  } catch {
    return { token: null, manter: false };
  }
}
function gravarToken(token: string, manter: boolean): void {
  try {
    gaveta(manter).setItem(CHAVE_REFRESH_TOKEN, token);
    gaveta(!manter).removeItem(CHAVE_REFRESH_TOKEN);
  } catch {
    // Sem gaveta, a sessão vale só enquanto a página estiver aberta.
  }
}
// Só o servidor recusando a sessão (4xx) a encerra. Rede caída, erro 5xx e "espere um pouco" (408, 429) são passageiros:
// apagar aí deslogava a pessoa por um tropeço do servidor, inclusive na aba nova que renova ao abrir.
function sessaoRecusada(erro: unknown): boolean {
  return erro instanceof ErroHttp && erro.status >= 400 && erro.status < 500 && erro.status !== 408 && erro.status !== 429;
}

// `somenteSe`: apaga só se o token guardado ainda for este (o que acabou de falhar). Com duas abas, a outra pode já
// ter renovado e gravado um token mais novo na mesma gaveta; apagar sem conferir derrubava a outra aba também.
function apagarToken(somenteSe?: string): void {
  try {
    if (somenteSe !== undefined && lerTokenSalvo().token !== somenteSe) return;
    localStorage.removeItem(CHAVE_REFRESH_TOKEN);
    sessionStorage.removeItem(CHAVE_REFRESH_TOKEN);
  } catch {
    // Nada a apagar.
  }
}

export interface UseAuthReturn {
  accessToken: string | null;
  usuario: UsuarioResponse | null;
  papeis: string[];
  // As permissões da conta (vêm do login e da renovação): o painel esconde do menu, da busca e da rota a tela que a
  // conta não consegue usar. Não é segurança: o banco recusa os dados de qualquer jeito.
  permissoes: string[];
  ehAdmin: boolean;
  podeAcessarPainelAdmin: boolean;
  // RF-015: a conta ainda não aceitou a versão vigente do Termo de Uso (AdminLayout mostra o aceite no lugar do
  // painel).
  aceitePendente: boolean;
  carregando: boolean;
  autenticado: boolean;
  // `manterConectado`: a caixa "Manter conectado neste computador" (marcada por padrão; desmarcada, a sessão acaba ao fechar o navegador).
  // `reativar`: o clique em "Reativar minha conta" no modal de exclusão agendada (ver ErroContaExclusaoAgendada).
  login: (email: string, senha: string, manterConectado: boolean, reativar?: boolean) => Promise<AuthResponseLogin>;
  // Login com Google: a conta nova volta com aceitePendente e passa pelo aceite do Termo de Uso (RF-015).
  entrarComGoogle: (credential: string, manterConectado: boolean, reativar?: boolean) => Promise<AuthResponseLogin>;
  cadastrar: (
    nome: string,
    email: string,
    senha: string,
    aceiteTermos: boolean,
  ) => Promise<AuthResponseRegister>;
  logout: () => Promise<void>;
  // Troca o token na hora (sem esperar os ~15 min): depois de aceitar o Termo, o token novo vem sem a pendência.
  renovarSessaoAgora: () => Promise<void>;
  authFetch: AuthFetch;
  atualizarUsuarioLocal: Dispatch<SetStateAction<UsuarioResponse | null>>;
}

// Chamado uma vez em App.tsx. accessToken só em memória; refreshToken na gaveta do "Manter conectado", então
// o F5 não pede login.
export function useAuth(): UseAuthReturn {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<UsuarioResponse | null>(null);
  // Nomes dos papéis da sessão atual: o dropdown do cabeçalho precisa saber se mostra "Painel Admin". Vem de
  // dentro de AuthResponseLogin (nest/src/3-auth, no login e na renovação); não é uma checagem de permissão de
  // verdade, só decide o que aparece na UI; toda ação real continua validada pelo backend/RLS a cada
  // requisição.
  const [papeis, setPapeis] = useState<string[]>([]);
  const [permissoes, setPermissoes] = useState<string[]>([]);
  const [aceitePendente, setAceitePendente] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [tokenInicial] = useState(lerTokenSalvo);
  const refreshTokenRef = useRef<string | null>(tokenInicial.token);
  // Em qual gaveta a chave de renovação mora (ver gaveta()): definido no login, mantido nas renovações.
  const manterConectadoRef = useRef<boolean>(tokenInicial.manter);
  // Promise compartilhada entre chamadas simultâneas de authFetch - ver
  // renovarSessao() logo abaixo.
  const refreshEmAndamentoRef = useRef<Promise<AuthResponseLogin> | null>(null);
  // Espelho síncrono do accessToken: authFetch precisa saber se JÁ existe token no instante da chamada, mesmo que
  // quem chamou tenha vindo de uma renderização anterior à renovação (o estado `accessToken` ficaria defasado).
  const accessTokenRef = useRef<string | null>(null);
  // GETs em voo, por caminho - ver comentário em authFetch mais abaixo.
  const requisicoesEmAndamentoRef = useRef<Map<string, Promise<Response>>>(new Map());

  // `manterConectado` só vem no login e no cadastro; a renovação não passa nada e continua na gaveta escolhida.
  const salvarSessao = useCallback((resultado: AuthResponseLogin, manterConectado?: boolean) => {
    if (manterConectado !== undefined) manterConectadoRef.current = manterConectado;
    setAccessToken(resultado.accessToken);
    accessTokenRef.current = resultado.accessToken;
    refreshTokenRef.current = resultado.refreshToken;
    gravarToken(resultado.refreshToken, manterConectadoRef.current);
    setUsuario(resultado.usuario);
    setPapeis(resultado.papeis);
    setPermissoes(resultado.permissoes);
    setAceitePendente(resultado.aceitePendente);
  }, []);

  // `tokenQueFalhou`: quando a limpeza vem de uma renovação recusada, o token guardado só é apagado se ainda for o
  // que falhou (ver apagarToken). Sem ele (Sair), apaga sempre.
  const limparSessao = useCallback((tokenQueFalhou?: string) => {
    setAccessToken(null);
    accessTokenRef.current = null;
    setUsuario(null);
    setPapeis([]);
    setPermissoes([]);
    setAceitePendente(false);
    refreshTokenRef.current = null;
    apagarToken(tokenQueFalhou);
  }, []);

  const login = useCallback(
    async (email: string, senha: string, manterConectado: boolean, reativar = false): Promise<AuthResponseLogin> => {
      const resultado = sessaoOuExclusaoAgendada(await authApi.login(email, senha, reativar));
      salvarSessao(resultado, manterConectado);
      return resultado;
    },
    [salvarSessao],
  );

  const entrarComGoogle = useCallback(
    async (credential: string, manterConectado: boolean, reativar = false): Promise<AuthResponseLogin> => {
      const resultado = sessaoOuExclusaoAgendada(await authApi.entrarComGoogle(credential, reativar));
      salvarSessao(resultado, manterConectado);
      return resultado;
    },
    [salvarSessao],
  );

  // Cadastro público: mesmo formato de resultado do login (accessToken/refreshToken/usuario/papeis), termina já
  // logado. Sem "Manter conectado" (a tela não tem a caixa): a sessão acaba ao fechar o navegador, como no login
  // com a caixa desmarcada.
  const cadastrar = useCallback(
    async (
      nome: string,
      email: string,
      senha: string,
      aceiteTermos: boolean,
    ): Promise<AuthResponseRegister> => {
      const resultado = await authApi.cadastro(nome, email, senha, aceiteTermos);
      salvarSessao(resultado, false);
      return resultado;
    },
    [salvarSessao],
  );

  // Uma renovação em voo por vez: o refresh é de uso único (auth.service.refresh.ts), e várias requisições com o
  // token vencido brigariam. Quem chega depois espera a mesma promise; o ref zera no fim.
  const renovarSessao = useCallback(
    (refreshToken: string): Promise<AuthResponseLogin> => {
      if (!refreshEmAndamentoRef.current) {
        refreshEmAndamentoRef.current = authApi
          .refresh(refreshToken)
          // Outra aba renovou antes e gravou um token mais novo na mesma gaveta (o desta aba ficou velho): tenta de
          // novo com o guardado, em vez de deslogar. Só uma vez, e só se o guardado for diferente do que falhou.
          .catch((erro: unknown) => {
            const guardado = lerTokenSalvo().token;
            if (guardado && guardado !== refreshToken) return authApi.refresh(guardado);
            throw erro;
          })
          .then((resultado) => {
            salvarSessao(resultado);
            return resultado;
          })
          .finally(() => {
            refreshEmAndamentoRef.current = null;
          });
      }
      return refreshEmAndamentoRef.current;
    },
    [salvarSessao],
  );

  // No carregamento, renova em silêncio pela mesma renovarSessao(), para um GET simultâneo não usar o mesmo
  // refresh token e apagar a sessão que a outra chamada acabou de salvar.
  useEffect(() => {
    const refreshToken = refreshTokenRef.current;
    if (!refreshToken) {
      setCarregando(false);
      return;
    }
    renovarSessao(refreshToken)
      .catch((erro: unknown) => {
        if (sessaoRecusada(erro)) limparSessao(refreshToken);
      })
      .finally(() => setCarregando(false));
  }, [renovarSessao, limparSessao]);

  const renovarSessaoAgora = useCallback(async (): Promise<void> => {
    const refreshToken = refreshTokenRef.current;
    if (refreshToken) {
      await renovarSessao(refreshToken);
    }
  }, [renovarSessao]);

  const logout = useCallback(async (): Promise<void> => {
    const tokenAtual = refreshTokenRef.current;
    limparSessao();
    esquecerEscolhaGoogle();
    if (tokenAtual) {
      await authApi.logout(tokenAtual).catch(() => {
        // A sessão daqui já foi limpa; se o servidor não respondeu, a sessão de lá expira sozinha (30 dias).
      });
    }
  }, [limparSessao]);

  // authFetch: SEMPRE manda Bearer quando tem accessToken. Se a resposta vier
  // 401 (access token expirado - dura só 15min), tenta renovar UMA vez com o
  // refresh token e repete a chamada original. Isso é o que todo o painel
  // admin usa pra falar com a API - nunca fetch() cru direto.
  const executarFetch = useCallback(
    async (caminho: string, opcoes: RequestInit): Promise<Response> => {
      // Headers monta a partir de qualquer formato de HeadersInit, sem as.
      const montarHeaders = (token: string | null): Headers => {
        const headers = new Headers();
        headers.set('Content-Type', 'application/json');
        new Headers(opcoes.headers).forEach((valor, chave) => headers.set(chave, valor));
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return headers;
      };

      // F5 com sessão salva: o token de acesso só existe depois da renovação inicial. Chamar a API antes disso
      // dava 401 no console e uma segunda renovação; esperar a mesma renovação (promise compartilhada) evita os dois.
      let tokenInicial = accessTokenRef.current;
      const refreshInicial = refreshTokenRef.current;
      if (!tokenInicial && refreshInicial) {
        try {
          tokenInicial = (await renovarSessao(refreshInicial)).accessToken;
        } catch (erro) {
          if (sessaoRecusada(erro)) limparSessao(refreshInicial);
        }
      }

      let resposta = await fetch(`${API_BASE_URL}${caminho}`, {
        ...opcoes,
        headers: montarHeaders(tokenInicial),
      });

      const refreshToken = refreshTokenRef.current;
      if (resposta.status === 401 && refreshToken) {
        try {
          const renovado = await renovarSessao(refreshToken);
          resposta = await fetch(`${API_BASE_URL}${caminho}`, {
            ...opcoes,
            headers: montarHeaders(renovado.accessToken),
          });
        } catch (erro) {
          if (sessaoRecusada(erro)) limparSessao(refreshToken);
        }
      }

      return resposta;
    },
    [renovarSessao, limparSessao],
  );

  const authFetch = useCallback(
    (caminho: string, opcoes: RequestInit = {}): Promise<Response> => {
      const metodo = (opcoes.method ?? 'GET').toUpperCase();

      // GETs iguais em voo dividem a mesma resposta (clone para cada um): o StrictMode roda os efeitos duas vezes em
      // desenvolvimento. Escrita nunca é deduplicada.
      if (metodo !== 'GET') {
        return acompanharRequisicao(executarFetch(caminho, opcoes));
      }

      let promessa = requisicoesEmAndamentoRef.current.get(caminho);
      if (!promessa) {
        promessa = acompanharRequisicao(executarFetch(caminho, opcoes));
        requisicoesEmAndamentoRef.current.set(caminho, promessa);
        void promessa.finally(() => {
          requisicoesEmAndamentoRef.current.delete(caminho);
        });
      }
      return promessa.then((resposta) => resposta.clone());
    },
    [executarFetch],
  );

  return {
    accessToken,
    usuario,
    papeis,
    permissoes,
    ehAdmin: papeis.includes('admin'),
    podeAcessarPainelAdmin: papeis.some((papel) => papel !== 'usuario' && papel !== 'pesquisador'),
    aceitePendente,
    carregando,
    autenticado: accessToken !== null,
    login,
    entrarComGoogle,
    cadastrar,
    logout,
    renovarSessaoAgora,
    authFetch,
    // Minha Conta usa isto depois de PATCH /usuario/:id com o próprio id: atualiza o nome/etc mostrado no
    // cabeçalho na hora, sem precisar de um refresh de token só para refletir a mudança.
    atualizarUsuarioLocal: setUsuario,
  };
}
