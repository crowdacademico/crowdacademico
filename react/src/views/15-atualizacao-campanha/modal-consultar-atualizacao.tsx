import { ModalFicha } from '../../components/crud/modal-ficha';
import { RodapeAcoes } from '../../components/crud/rodape-acoes';
import {
  classeBadgeSituacaoAtualizacao,
  rotuloSituacaoAtualizacao,
  textoMotivoModeracao,
} from '../../services/15-atualizacao-campanha/constants/atualizacao-campanha.constants';
import type { AtualizacaoCampanhaResponse } from '../../services/15-atualizacao-campanha/type/atualizacao-campanha.type';
import { ListaAtualizacoes } from '../publico/lista-atualizacoes';

interface ModalConsultarAtualizacaoProps {
  atualizacao: AtualizacaoCampanhaResponse;
  // Título da campanha embaixo do título do modal (o Estúdio lista várias campanhas).
  subtitulo?: string;
  // Quem vê é o dono (texto da situação igual ao da tabela, rotuloSituacaoAtualizacao).
  doDono?: boolean;
  aoFechar: () => void;
}

// Consultar uma atualização (Estúdio > Atualizações e a seção Atualizações da campanha): o mesmo cartão que o apoiador
// vê na página pública (ListaAtualizacoes), com a situação em cima e, se a moderação excluiu, o motivo. Só leitura.
export function ModalConsultarAtualizacao({ atualizacao, subtitulo, doDono = true, aoFechar }: ModalConsultarAtualizacaoProps) {
  return (
    <ModalFicha
      titulo="Atualização"
      subtitulo={subtitulo}
      aoFechar={aoFechar}
      rodape={<RodapeAcoes aoCancelar={aoFechar} rotuloCancelar="Fechar" />}
    >
      <p className="mb-4">
        <span className={classeBadgeSituacaoAtualizacao(atualizacao)}>{rotuloSituacaoAtualizacao(atualizacao, doDono)}</span>
      </p>
      {atualizacao.ocultadaModeracao && (
        <p className="paragrafo texto-padrao mb-4">Motivo da exclusão: {textoMotivoModeracao(atualizacao)}</p>
      )}
      <ListaAtualizacoes atualizacoes={[atualizacao]} />
    </ModalFicha>
  );
}
