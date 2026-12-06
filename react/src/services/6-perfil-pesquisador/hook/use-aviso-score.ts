import { useToast } from '../../../components/layout/toast/use-toast';
import { perfilPesquisadorApi } from '../api/perfil-pesquisador.api';
import type { AuthFetch } from '../../3-auth/type/auth.type';

// Aviso da pontuação depois de uma ação que pode mudá-la (link acadêmico, vínculo, título). Na própria conta fala com
// a pessoa ("Sua pontuação subiu 4 pontos."); no painel, "Ana: pontuação +4 pontos". Sem o id nos dois: é número
// interno. Aparece mesmo sem mudança; ponto perdido sai no aviso laranja. A nota é pública e o banco a recalcula na
// mesma gravação, então lida antes e depois a diferença é exata e segue qualquer peso da tela Pontuação. Sem nota
// (falha na leitura), o aviso só não aparece.
export function useAvisoScore(authFetch: AuthFetch, idUsuario: number, nomeUsuario?: string, contaPropria = false) {
  const { mostrar } = useToast();

  const lerScore = () =>
    perfilPesquisadorApi
      .buscarScore(authFetch, idUsuario)
      .then((score) => score.scoreTotal)
      .catch(() => null);

  const avisarScore = (antes: number | null, depois: number | null) => {
    if (antes === null || depois === null) return;
    const diferenca = depois - antes;
    const quantos = `${Math.abs(diferenca)} ${Math.abs(diferenca) === 1 ? 'ponto' : 'pontos'}`;
    const texto = contaPropria
      ? diferenca === 0
        ? 'Sua pontuação não mudou.'
        : `Sua pontuação ${diferenca < 0 ? 'caiu' : 'subiu'} ${quantos}.`
      : `${nomeUsuario ?? 'Pesquisador'}: pontuação ${diferenca < 0 ? '-' : '+'}${quantos}`;
    mostrar(texto, undefined, diferenca < 0 ? 'aviso' : 'sucesso');
  };

  return { lerScore, avisarScore };
}
