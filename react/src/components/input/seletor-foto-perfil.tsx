import { useRef, useState, type ChangeEvent } from 'react';
import { pedirConfirmacao } from '../crud/confirmacao';
import { AvatarUsuario, type TamanhoAvatar } from '../layout/avatar-usuario';
import { Dica } from '../layout/tooltip';
import { ErroHttp } from '../../services/constant/api/http.util';
import { traduzirErro } from '../../services/constant/api/traduzir-erro.util';
import { arquivoApi } from '../../services/26-arquivo/api/arquivo.api';
import { reduzirImagemNoNavegador, TIPOS_REDUZIVEIS } from '../../services/26-arquivo/util/reduzir-imagem.util';
import { useConfiguracoes } from '../../services/11-configuracoes/hook/use-configuracoes';
import { formatarTamanhoArquivo } from '../../services/constant/util/formatacao.util';
import type { AuthFetch } from '../../services/3-auth/type/auth.type';

// Tipos aceitos: TIPOS_REDUZIVEIS (reduzir-imagem.util.ts). Este teto é antes da redução, só para recusar cedo um
// arquivo absurdo; o teto real é o do backend, lido da configuração.
const TAMANHO_MAXIMO_BRUTO_BYTES = 30 * 1024 * 1024;
// Mesmos números do perfil 'avatar' em PERFIL_PROCESSAMENTO_POR_CONTEXTO
// (nest/src/26-arquivo/constants/arquivo.constants.ts) - sem import cruzado entre
// os repositórios, mantenha os dois em sincronia manualmente se mudar.
const PERFIL_REDUCAO_AVATAR = { larguraMaxima: 512, qualidade: 80 };

// Avatar editável: sobe o arquivo (iniciar, enviar ao bucket, confirmar) mas não salva o usuário; devolve o
// resultado por aoAlterar, e quem usa decide quando gravar. aoAlterar(null, null) = removida de propósito; quem
// usa guarda undefined como "nada escolhido" para distinguir os dois casos.
interface SeletorFotoPerfilProps {
  authFetch: AuthFetch;
  nome?: string | null;
  url?: string | null;
  aoAlterar: (idArquivo: number | null, url: string | null) => void;
  tamanho?: TamanhoAvatar;
  desabilitado?: boolean;
}

export function SeletorFotoPerfil({
  authFetch,
  nome,
  url,
  aoAlterar,
  tamanho = 'xl',
  desabilitado = false,
}: SeletorFotoPerfilProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  // 0 a 100 enquanto os bytes sobem para o armazenamento; null nos outros passos (reduzir, iniciar, confirmar).
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erroLocal, setErroLocal] = useState('');

  // `arquivo_tamanho_maximo_imagem_bytes` já vive em `configuracoes` (marcada `publica`): lida daqui em vez de
  // duplicada à mão (uma constante fixa neste arquivo e no Nest ao mesmo tempo ficaria sincronizada só de boa
  // vontade). O valor padrão abaixo é só o que aparece por uma fração de segundo antes do
  // `ConfiguracoesProvider` terminar de carregar; depois disso, sempre reflete o que o Admin configurou.
  const tamanhoMaximoAvatarBytes = useConfiguracoes().obterNumero('arquivo_tamanho_maximo_imagem_bytes', 8 * 1024 * 1024);

  const processarArquivo = async (arquivoEscolhido: File) => {
    setErroLocal('');

    if (!TIPOS_REDUZIVEIS.includes(arquivoEscolhido.type)) {
      setErroLocal('Formato não aceito. Envie um JPEG, PNG ou WebP.');
      return;
    }
    if (arquivoEscolhido.size > TAMANHO_MAXIMO_BRUTO_BYTES) {
      setErroLocal('Imagem muito grande para processar.');
      return;
    }

    setEnviando(true);
    try {
      // Reduz no navegador antes de subir (mais rápido e longe dos 5 min da URL). Se falhar, sobe o original; o
      // backend processa de novo de qualquer jeito.
      const arquivo = await reduzirImagemNoNavegador(
        arquivoEscolhido,
        PERFIL_REDUCAO_AVATAR,
      );

      if (arquivo.size > tamanhoMaximoAvatarBytes) {
        // `finally` abaixo cuida de setEnviando(false) neste return também.
        // Mensagem calcula o MB a partir da config (não hardcoded) - se o
        // Admin mudar `arquivo_tamanho_maximo_imagem_bytes`, o texto some
        // sozinho.
        setErroLocal(`Imagem muito grande - o tamanho máximo é ${formatarTamanhoArquivo(tamanhoMaximoAvatarBytes)}.`);
        return;
      }

      const uploadPreAssinado = await arquivoApi.iniciarUpload(authFetch, {
        nomeOriginal: arquivo.name,
        tipoMime: arquivo.type,
        tamanhoBytes: arquivo.size,
      });

      await arquivoApi.enviarParaBucket(uploadPreAssinado, arquivo, setProgresso);
      setProgresso(null);

      const arquivoConfirmado = await arquivoApi.confirmarUpload(authFetch, {
        chave: uploadPreAssinado.chave,
        nomeOriginal: arquivo.name,
        tipoMime: arquivo.type,
        tamanhoBytes: arquivo.size,
        // Diz ao backend qual teto de redimensionamento usar (512px pra
        // avatar) - ver PERFIL_PROCESSAMENTO_POR_CONTEXTO em
        // nest/src/26-arquivo/constants/arquivo.constants.ts.
        contexto: 'avatar',
      });

      aoAlterar(arquivoConfirmado.idArquivo, arquivoConfirmado.url);
    } catch (erroRequisicao) {
      // Só erro do backend passa por traduzirErro; validação local e falha no PUT já vêm com mensagem própria.
      setErroLocal(
        erroRequisicao instanceof ErroHttp
          ? traduzirErro(erroRequisicao)
          : erroRequisicao instanceof Error
            ? erroRequisicao.message
            : String(erroRequisicao),
      );
    } finally {
      setEnviando(false);
      setProgresso(null);
    }
  };

  const aoSelecionarArquivo = (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.target.files?.[0];
    // Zera o valor do input - sem isso, escolher o MESMO arquivo duas vezes
    // seguidas (ex.: tentou, deu erro de tamanho, cortou a imagem, tentou
    // de novo com o mesmo nome) não dispara onChange na segunda vez.
    evento.target.value = '';
    if (arquivo) {
      void processarArquivo(arquivo);
    }
  };

  // Remover foto: não apaga nada AQUI, só sinaliza a intenção para o pai (aoAlterar(null, null)); o arquivo de
  // verdade (linha desativada + bytes apagados do bucket) só some quando quem usa este componente salvar de
  // fato (PATCH /usuario com idImagemPerfil: null: usuario.service.update.ts já cuida da limpeza, mesmo caminho
  // que desativa a foto ANTIGA ao trocar por uma nova).
  const aoRemover = async () => {
    const confirmou = await pedirConfirmacao({
      titulo: 'Remover a foto de perfil?',
      texto: 'A foto sai quando você salvar.',
      rotuloConfirmar: 'Remover foto',
      perigo: true,
    });
    if (!confirmou) {
      return;
    }
    setErroLocal('');
    aoAlterar(null, null);
  };

  return (
    <div>
      <div className="relative inline-block">
        <AvatarUsuario nome={nome} foto={url} tamanho={tamanho} forma="circulo" />

        {enviando && (
          <div className="absolute inset-0 rounded-full flex items-center justify-center fundo-escurecido texto-sobre-cor">
            {progresso === null ? (
              <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
            ) : (
              <span className="legenda enfase texto-herdado" role="status">
                {progresso}%
              </span>
            )}
          </div>
        )}

        {!desabilitado && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={enviando}
            aria-label="Alterar foto de perfil"
            className="legenda dica absolute -bottom-1 -right-1 w-7 h-7 rounded-full fundo-escuro hover:opacity-80 texto-sobre-cor flex items-center justify-center border-2 borda-cartao shadow transition-colors disabled:opacity-60"
          >
            <i className="fa-solid fa-camera" aria-hidden="true"></i>
            <Dica texto="Alterar foto de perfil" curta />
          </button>
        )}

        {!desabilitado && url && (
          <button
            type="button"
            onClick={aoRemover}
            disabled={enviando}
            aria-label="Remover foto de perfil"
            className="legenda dica absolute -bottom-1 -left-1 w-7 h-7 rounded-full fundo-erro-forte hover:opacity-80 texto-sobre-cor flex items-center justify-center border-2 borda-cartao shadow transition-colors disabled:opacity-60"
          >
            <i className="fa-solid fa-trash" aria-hidden="true"></i>
            <Dica texto="Remover foto de perfil" curta />
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={TIPOS_REDUZIVEIS.join(',')}
          className="hidden"
          onChange={aoSelecionarArquivo}
        />
      </div>

      {erroLocal && <p className="legenda enfase erro-campo max-w-(--largura-legenda-foto)">{erroLocal}</p>}
    </div>
  );
}
