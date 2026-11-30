// Rodapé de modal e de formulário: botão secundário (Cancelar, Voltar, Fechar) + ações (Salvar, Criar, Confirmar
// exclusão...). Enquanto `ocupado`, a ação fica desabilitada e mostra `rotuloOcupado` ("Salvando..."). Sem
// `acao`, sobra só o botão secundário, à direita, com a largura de um botão de dupla (rodapé "Fechar" do Consultar). Mais de uma ação (ex.:
// Salvar e Enviar para aprovação): passe uma lista; ficam na ordem dada, depois do secundário.
//
// Todo par de ações do sistema (cancelar ou desfazer + confirmar) passa por aqui, no rodapé do modal ou no fim de
// uma seção: é o que garante a mesma largura em toda tela.
//
// `formulario`: o botão de ação vira `type="submit"` e submete o `<form>` com esse id, mesmo que o form viva
// fora do rodapé (o rodapé do ModalFicha fica fora do `<form>`). Sem ele, é um botão comum que chama `aoClicar`.
import { ResumoAlteracoes } from './resumo-alteracoes';

export interface AcaoRodape {
  rotulo: string;
  rotuloOcupado?: string;
  ocupado?: boolean;
  desabilitado?: boolean;
  aoClicar?: () => void;
  formulario?: string;
  perigo?: boolean;
  // Com `perigo`: a ação de perigo mais forte (vermelho sólido, `.btn-danger-forte`) ao lado da comum (pastel), o mesmo
  // par dos verdes: ex.: "Excluir e bloquear" ao lado de "Excluir".
  forte?: boolean;
  // Ação positiva que não é a principal (verde claro, `.btn-sucesso`), ao lado da principal (verde forte): ex.: "Marcar
  // como pago" ao lado de "Reenfileirar".
  secundaria?: boolean;
  // Parece indisponível, mas continua clicável: o clique mostra o motivo (ver .btn[aria-disabled] em 4-componentes.css).
  aparenciaIndisponivel?: boolean;
  // Texto ao passar o mouse (ex.: com aparenciaIndisponivel, o que falta para a ação valer).
  dica?: string;
}

interface RodapeAcoesProps {
  aoCancelar: () => void;
  rotuloCancelar?: string;
  // Botão secundário que não se aplica agora (ex.: Desfazer sem nada alterado).
  cancelarDesabilitado?: boolean;
  acao?: AcaoRodape | AcaoRodape[];
  // Largura máxima do conjunto, alinhado à direita. Sem ela, sai pelo número de botões: 'sm' para dois, 'xl' para
  // três. 'md' para rótulo de ação longo; 'cheia' ocupa o espaço todo (rodapé de página).
  largura?: 'sm' | 'md' | 'xl' | 'cheia';
  // Modais de Alterar: a frase do que mudou e ainda não foi salvo, à esquerda dos botões (ResumoAlteracoes).
  mudancas?: string[];
}

const CLASSE_LARGURA = {
  sm: ' max-w-(--largura-rodape-acoes) ml-auto',
  md: ' max-w-(--largura-rodape-acoes-media) ml-auto',
  xl: ' max-w-(--largura-rodape-acoes-larga) ml-auto',
  cheia: '',
};

export function RodapeAcoes({
  aoCancelar,
  rotuloCancelar = 'Cancelar',
  cancelarDesabilitado = false,
  acao,
  largura: larguraPedida,
  mudancas,
}: RodapeAcoesProps) {
  if (mudancas) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ResumoAlteracoes mudancas={mudancas} />
        <div className="flex-1">
          <RodapeAcoes aoCancelar={aoCancelar} rotuloCancelar={rotuloCancelar} cancelarDesabilitado={cancelarDesabilitado} acao={acao} largura={larguraPedida} />
        </div>
      </div>
    );
  }
  const acoes = Array.isArray(acao) ? acao : acao ? [acao] : [];
  const largura = larguraPedida ?? (acoes.length >= 2 ? 'xl' : 'sm');
  // Botão sozinho: mesma largura de um botão de dupla (metade direita da mesma caixa). Esticado ele ocupava o
  // rodapé inteiro; só do tamanho do texto, ficava miúdo perto dos outros rodapés.
  if (acoes.length === 0) {
    return (
      // Grade de 2 colunas com o mesmo espaço entre elas do rodapé de dupla: o botão na 2ª coluna sai com a largura
      // exata de um botão de dupla, sem medida escrita à mão.
      <div className={'grid grid-cols-2 gap-3' + CLASSE_LARGURA[largura]}>
        <button type="button" onClick={aoCancelar} className="btn btn-secondary col-start-2">
          {rotuloCancelar}
        </button>
      </div>
    );
  }
  return (
    // Texto do botão nunca quebra (o botão ficaria alto); se não couber na tela, o botão desce para a linha de baixo.
    <div className={'flex flex-wrap gap-3' + CLASSE_LARGURA[largura]}>
      <button type="button" onClick={aoCancelar} disabled={cancelarDesabilitado} className="btn btn-secondary flex-1 whitespace-nowrap">
        {rotuloCancelar}
      </button>
      {acoes.map((item) => (
        <button
          key={item.rotulo}
          type={item.formulario ? 'submit' : 'button'}
          {...(item.formulario ? { form: item.formulario } : {})}
          onClick={item.aoClicar}
          disabled={item.ocupado || item.desabilitado}
          aria-disabled={item.aparenciaIndisponivel ? true : undefined}
          title={item.dica}
          className={'btn flex-1 whitespace-nowrap ' + (item.perigo ? (item.forte ? 'btn-danger-forte' : 'btn-danger') : item.secundaria ? 'btn-sucesso' : 'btn-primary')}
        >
          {item.ocupado && item.rotuloOcupado ? item.rotuloOcupado : item.rotulo}
        </button>
      ))}
    </div>
  );
}
