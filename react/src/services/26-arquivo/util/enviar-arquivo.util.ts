import { arquivoApi } from '../api/arquivo.api';
import { reduzirImagemNoNavegador } from './reduzir-imagem.util';
import type { AuthFetch } from '../../3-auth/type/auth.type';
import { ErroHttp } from '../../constant/api/http.util';
import type {
  ArquivoRequestStartUpload,
  ArquivoResponse,
  ArquivoResponseUploadStarted,
  ContextoArquivo,
} from '../type/arquivo.type';

// Mesmos números dos perfis 'atualizacao' e 'campanha' em PERFIL_PROCESSAMENTO_POR_CONTEXTO
// (nest/src/26-arquivo/constants/arquivo.constants.ts).
const PERFIL_REDUCAO_ANEXO = { larguraMaxima: 1600, qualidade: 78 };

// Envia um anexo de atualização nos 3 passos do módulo
// 26-arquivo (iniciar, subir ao armazenamento, confirmar). A imagem é reduzida no navegador antes; o PDF vai como está.
// O tipo e o tamanho quem confere de verdade é o backend. O arquivo fica sem dono até ser ligado a uma atualização;
// se nunca for, a limpeza automática apaga.
//
// Intervalo mínimo entre envios (parâmetro do admin, RF-094): quando o backend responde 429 com `aguardarSegundos`,
// espera esse tempo e tenta de novo, avisando por `aoAguardar` (a tela mostra a contagem). Assim vários anexos
// seguidos (RF-053) passam sem a pessoa fazer nada (28-11-2026). Só espera quando o backend diz quanto; outro
// erro, ou um 429 sem esse número, sobe como sempre.
interface OpcoesEnvioAnexo {
  aoProgresso?: (percentual: number) => void;
  aoAguardar?: (segundos: number) => void;
  contexto?: Exclude<ContextoArquivo, 'avatar'>;
}

const TENTATIVAS_INICIAR_UPLOAD = 3;

async function iniciarRespeitandoIntervalo(
  authFetch: AuthFetch,
  dados: ArquivoRequestStartUpload,
  aoAguardar?: (segundos: number) => void,
): Promise<ArquivoResponseUploadStarted> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await arquivoApi.iniciarUpload(authFetch, dados);
    } catch (erro: unknown) {
      const segundos = erro instanceof ErroHttp && erro.status === 429 ? erro.aguardarSegundos : undefined;
      if (segundos === undefined || tentativa >= TENTATIVAS_INICIAR_UPLOAD) throw erro;
      aoAguardar?.(segundos);
      await new Promise((resolver) => setTimeout(resolver, segundos * 1000));
    }
  }
}

export async function enviarAnexo(
  authFetch: AuthFetch,
  escolhido: File,
  { aoProgresso, aoAguardar, contexto = 'atualizacao' }: OpcoesEnvioAnexo = {},
): Promise<ArquivoResponse> {
  const arquivo = escolhido.type.startsWith('image/')
    ? await reduzirImagemNoNavegador(escolhido, PERFIL_REDUCAO_ANEXO)
    : escolhido;
  const dados = { nomeOriginal: arquivo.name, tipoMime: arquivo.type, tamanhoBytes: arquivo.size };
  const upload = await iniciarRespeitandoIntervalo(authFetch, dados, aoAguardar);
  await arquivoApi.enviarParaBucket(upload, arquivo, aoProgresso);
  return arquivoApi.confirmarUpload(authFetch, { ...dados, chave: upload.chave, contexto });
}
