import { useState } from 'react';
import { CaixaAviso } from '../../components/crud/caixa-aviso';
import { CampoFicha } from '../../components/crud/ficha-consulta';
import { ModalExcluirItem } from '../../components/crud/modal-excluir-item';
import { confirmacaoConfere } from '../../components/input/confirmacao-confere';
import { ConfirmacaoDigitada } from '../../components/input/confirmacao-digitada';
import { usuarioApi } from '../../services/1-usuario/api/usuario.api';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';

interface ModalExcluirUsuarioProps {
  idUsuario: number;
  nome: string;
  email: string;
  emailVerificado: boolean;
  auth: Pick<UseAuthReturn, 'authFetch'>;
  aoFechar: () => void;
  aoExcluido: () => void;
}

// Excluir - exclusão LÓGICA (usuario.deletado = TRUE via excluir_conta_usuario()), confirmada digitando o e-mail. Não
// precisa buscar nada sozinho (nome/e-mail já vêm da linha da tabela do chamador).
export function ModalExcluirUsuario({ idUsuario, nome, email, emailVerificado, auth, aoFechar, aoExcluido }: ModalExcluirUsuarioProps) {
  const [confirmacao, setConfirmacao] = useState('');

  return (
    <ModalExcluirItem
      nome={nome}
      subtitulo="Não existe botão de desfazer no painel."
      bloqueado={!confirmacaoConfere(confirmacao, email)}
      campos={
        <>
          <CampoFicha rotulo="id" valor={idUsuario} />
          <CampoFicha rotulo="Nome" valor={nome} />
          <CampoFicha rotulo="E-mail" valor={email} largura="cheia" />
          <CampoFicha rotulo="E-mail verificado" valor={emailVerificado ? 'Sim' : 'Não'} />
        </>
      }
      // Fora de `explicacao`: este aviso fica no tom neutro, não no vermelho dos catálogos.
      extra={
        <>
          <CaixaAviso titulo="O que acontece de verdade">
            <p>
              A conta é marcada como excluída (exclusão lógica), não apagada do banco: o login
              deixa de funcionar e o perfil some do público na hora, mas o registro continua
              existindo para auditoria e conformidade com a LGPD. Não existe um botão de
              "restaurar" no painel - reverter isso hoje exige acesso direto ao banco.
            </p>
          </CaixaAviso>
          <ConfirmacaoDigitada oQue="o e-mail" esperado={email} valor={confirmacao} aoMudar={setConfirmacao} />
        </>
      }
      remover={() => usuarioApi.remover(auth.authFetch, idUsuario)}
      mensagemSucesso="Usuário excluído com sucesso."
      detalheSucesso={`ID: ${idUsuario} foi excluído`}
      aoFechar={aoFechar}
      aoExcluido={aoExcluido}
    />
  );
}
