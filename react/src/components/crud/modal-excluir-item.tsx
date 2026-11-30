import type { ReactNode } from 'react';
import { CaixaAviso } from './caixa-aviso';
import { SecaoFicha } from './ficha-consulta';
import { ModalFicha } from './modal-ficha';
import { RodapeAcoes } from './rodape-acoes';
import { useErroToast } from '../layout/toast/use-erro-toast';
import { useToast } from '../layout/toast/use-toast';
import { useEnvio } from '../../services/constant/hook/use-envio';

interface ModalExcluirItemProps {
  // Nome do item no título ("Excluir "Lattes"").
  nome: string;
  // Os CampoFicha de "O que será excluído".
  campos: ReactNode;
  // O que o banco faz de verdade (bloqueia se em uso, apaga pra sempre se não). Sem ela, a caixa de aviso não aparece.
  explicacao?: ReactNode;
  // Escolha antes de confirmar, abaixo da explicação (ex.: "Manter o registro" das Atualizações).
  extra?: ReactNode;
  // Quando a exclusão pode ser desfeita (mantendo o registro), troca o "não pode ser desfeita".
  subtitulo?: string;
  // Selos ao lado do título (o Termo mostra o tipo e se é a vigente).
  badges?: ReactNode[];
  // O Confirmar só destrava depois de uma condição (o Usuário pede o e-mail digitado, no `extra`).
  bloqueado?: boolean;
  remover: () => Promise<void>;
  mensagemSucesso: string;
  detalheSucesso?: string;
  aoFechar: () => void;
  aoExcluido: () => void;
}

// Excluir de item de catálogo (tipo de link, área, motivo, versão do Termo) e de usuário: mostra o que será excluído, explica o que acontece e
// confirma. Se o item estiver em uso, o 409 do backend (com a contagem de onde está em uso) aparece no topo.
export function ModalExcluirItem({
  nome,
  campos,
  explicacao,
  extra,
  subtitulo = 'Esta ação não pode ser desfeita.',
  badges,
  bloqueado = false,
  remover,
  mensagemSucesso,
  detalheSucesso,
  aoFechar,
  aoExcluido,
}: ModalExcluirItemProps) {
  const { mostrar } = useToast();
  const { erro, reportarErro, limparErro } = useErroToast({ mostraTexto: true });
  const { ocupado: excluindo, executar } = useEnvio(reportarErro, limparErro);

  const excluir = () =>
    executar(async () => {
      await remover();
      mostrar(mensagemSucesso, detalheSucesso);
      aoExcluido();
      aoFechar();
    });

  return (
    <ModalFicha
      titulo={`Excluir "${nome}"`}
      subtitulo={subtitulo}
      badges={badges}
      aoFechar={aoFechar}
      rodape={
        <RodapeAcoes
          aoCancelar={aoFechar}
          acao={{
            rotulo: 'Confirmar exclusão',
            rotuloOcupado: 'Excluindo...',
            ocupado: excluindo,
            desabilitado: bloqueado,
            aoClicar: () => void excluir(),
            perigo: true,
          }}
        />
      }
      erro={erro}
    >
      <SecaoFicha titulo="O que será excluído">{campos}</SecaoFicha>
      {explicacao && (
        <CaixaAviso titulo="O que acontece de verdade" tom="erro">
          <p>{explicacao}</p>
        </CaixaAviso>
      )}
      {extra}
    </ModalFicha>
  );
}
