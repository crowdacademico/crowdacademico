import { API_BASE_URL } from '../../constant/constants/api.constants';
import { tratarResposta } from '../../constant/api/http.util';
import { acompanharRequisicao } from '../../../components/layout/barra-carregamento/atividade-rede';
import type { AuthFetch } from '../../3-auth/type/auth.type';
import type {
  ArquivoRequestConfirmUpload,
  ArquivoRequestStartUpload,
  ArquivoResponse,
  ArquivoResponseUploadStarted,
  AvatarResolvido,
} from '../type/arquivo.type';

// Upload em 2 passos (DOCUMENTACAO_BACKEND.md §8.3): iniciar, PUT direto no bucket (sem authFetch: outro host,
// sem Authorization) e confirmar. Os GETs são públicos e usam fetch cru.
export const arquivoApi = {
  iniciarUpload: (
    authFetch: AuthFetch,
    dados: ArquivoRequestStartUpload,
  ): Promise<ArquivoResponseUploadStarted> =>
    authFetch('/arquivo/upload/iniciar', {
      method: 'POST',
      body: JSON.stringify(dados),
    }).then(tratarResposta<ArquivoResponseUploadStarted>),

  confirmarUpload: (authFetch: AuthFetch, dados: ArquivoRequestConfirmUpload): Promise<ArquivoResponse> =>
    authFetch('/arquivo/upload/confirmar', {
      method: 'POST',
      body: JSON.stringify(dados),
    }).then(tratarResposta<ArquivoResponse>),

  // cabecalhosObrigatorios vão exatamente como vieram (a assinatura confere). XMLHttpRequest, não fetch: só ele
  // informa o progresso do envio (aoProgresso, 0 a 100).
  enviarParaBucket: (
    uploadPreAssinado: ArquivoResponseUploadStarted,
    arquivo: Blob | File,
    aoProgresso?: (percentual: number) => void,
  ): Promise<void> =>
    acompanharRequisicao(
      new Promise<void>((resolver, rejeitar) => {
        const falha = () =>
          new Error('Falha ao enviar o arquivo para o armazenamento (URL pode ter expirado - tente de novo).');
        const requisicao = new XMLHttpRequest();
        requisicao.open(uploadPreAssinado.metodo, uploadPreAssinado.urlUpload);
        Object.entries(uploadPreAssinado.cabecalhosObrigatorios).forEach(([chave, valor]) =>
          requisicao.setRequestHeader(chave, valor),
        );
        requisicao.upload.onprogress = (evento) => {
          if (aoProgresso && evento.lengthComputable) {
            aoProgresso(Math.round((evento.loaded / evento.total) * 100));
          }
        };
        requisicao.onload = () => (requisicao.status >= 200 && requisicao.status < 300 ? resolver() : rejeitar(falha()));
        requisicao.onerror = () => rejeitar(falha());
        requisicao.send(arquivo);
      }),
    ),

  remover: (authFetch: AuthFetch, id: number | string): Promise<void> =>
    authFetch(`/arquivo/${id}`, { method: 'DELETE' }).then(tratarResposta<void>),

  // url pronta para <img>, ou null sem foto (o AvatarUsuario desenha as iniciais).
  buscarAvatarPorUsuario: (idUsuario: number | string): Promise<AvatarResolvido> =>
    fetch(`${API_BASE_URL}/arquivo/avatar/${idUsuario}`).then(tratarResposta<AvatarResolvido>),
};
