import { CampoFicha } from '../../components/crud/ficha-consulta';
import { ModalExcluirItem } from '../../components/crud/modal-excluir-item';
import { termoUsoApi } from '../../services/5-termo-uso/api/termo-uso.api';
import { ROTULO_TIPO_TERMO } from '../../services/5-termo-uso/constants/termo-uso-tipos.constants';
import { formatarData } from '../../services/constant/util/formatacao.util';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';
import type { TermoUsoResponse } from '../../services/5-termo-uso/type/termo-uso.type';
import { etiquetasTermoUso } from './etiquetas-termo-uso';

interface ModalExcluirTermoUsoProps {
  auth: Pick<UseAuthReturn, 'authFetch'>;
  termo: TermoUsoResponse;
  aoFechar: () => void;
  aoExcluido: () => void;
}

// Excluir: como Criar não ativa mais sozinho, um rascunho com muito erro de português pode simplesmente ser
// apagado (para não sujar o banco). Confirmação simples (sem digitar nada, diferente de ModalExcluirUsuario). A
// versão vigente e a versão já aceita por alguém nunca são excluídas (RF-095: o aceite é a prova do que a pessoa
// aceitou); nesses casos o backend recusa e a mensagem dele aparece aqui.
export function ModalExcluirTermoUso({ auth, termo, aoFechar, aoExcluido }: ModalExcluirTermoUsoProps) {
  return (
    <ModalExcluirItem
      nome={termo.versao}
      subtitulo="Não existe botão de desfazer no painel."
      badges={etiquetasTermoUso(termo)}
      campos={
        <>
          <CampoFicha rotulo="id" valor={termo.idTermo} />
          <CampoFicha rotulo="Tipo" valor={ROTULO_TIPO_TERMO[termo.tipo]} />
          <CampoFicha rotulo="Nome / Versão" valor={termo.versao} />
          <CampoFicha rotulo="Criada em" valor={formatarData(termo.criadoEm)} />
          {/* Começo do texto, para ver qual rascunho é antes de apagar. */}
          <CampoFicha
            rotulo="Início do texto"
            largura="cheia"
            valor={<span className="paragrafo-denso whitespace-pre-wrap line-clamp-6 texto-herdado">{termo.conteudo}</span>}
          />
        </>
      }
      remover={() => termoUsoApi.excluir(auth.authFetch, termo.idTermo)}
      mensagemSucesso="Excluído com sucesso."
      detalheSucesso={`Versão "${termo.versao}" foi excluída.`}
      aoFechar={aoFechar}
      aoExcluido={aoExcluido}
    />
  );
}
