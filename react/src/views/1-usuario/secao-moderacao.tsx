import { SecaoSuspensao, type EstadoSuspensao } from '../../components/crud/secao-suspensao';
import { usuarioApi } from '../../services/1-usuario/api/usuario.api';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';

interface SecaoModeracaoProps {
  auth: Pick<UseAuthReturn, 'authFetch' | 'permissoes'>;
  idUsuario: number | string;
  aoMudar?: (estado: EstadoSuspensao | null) => void;
}

// Moderação: suspender/revogar CONTA, dentro de Alterar Usuário porque é ação sobre a MESMA conta que a tela já
// edita, não uma tela própria.
export function SecaoModeracao({ auth, idUsuario, aoMudar }: SecaoModeracaoProps) {
  return (
    <SecaoSuspensao
      titulo="Suspensão da conta"
      explicacao="Suspender bloqueia o login desta conta pelo prazo escolhido, com motivo obrigatório (fica visível para quem tentar entrar)."
      rotuloSuspenso="Suspenso até"
      rotuloSuspender="Suspender usuário"
      mensagemSuspenso="Usuário suspenso com sucesso."
      mensagemRevogado="Suspensão revogada com sucesso."
      buscar={() => usuarioApi.buscarSuspensao(auth.authFetch, idUsuario)}
      suspender={(ate, motivo) => usuarioApi.suspender(auth.authFetch, idUsuario, ate, motivo)}
      revogar={() => usuarioApi.revogarSuspensao(auth.authFetch, idUsuario)}
      aoMudar={aoMudar}
      podeAlterar={auth.permissoes.includes('usuario_suspender')}
    />
  );
}
