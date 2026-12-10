import { Tooltip } from '../../components/layout/tooltip';
import { PAGAMENTO_AUTOMATICO, type TarefaAutomatica } from '../../services/11-configuracoes/constants/tarefas-automaticas.constants';
import { CardsTarefasAutomaticas } from '../../views/11-configuracoes/cards-tarefas-automaticas';
import { useAuthFetchRegistrado } from '../servicos/hook/use-chamada-registrada';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';

interface TarefasComRodarAgoraProps {
  auth: Pick<UseAuthReturn, 'authFetch'>;
  // Os cards desta tela: a T5 mostra as do pagamento, a T6 a do envio de e-mail.
  cards: TarefaAutomatica[];
  provedorDeTeste: boolean;
  intervalosMinutos: Partial<Record<string, number>>;
  // A tarefa rodando agora (o botão dela gira; os outros esperam).
  rodando: string | null;
  aoRodar: (tarefa: TarefaAutomatica) => void;
  aoErro: (erro: unknown) => void;
}

// Os cards das tarefas automáticas com o "Rodar agora", que roda na hora, ligada ou não (só no Campo de Testes).
export function TarefasComRodarAgora({ auth, cards, provedorDeTeste, intervalosMinutos, rodando, aoRodar, aoErro }: TarefasComRodarAgoraProps) {
  const authFetch = useAuthFetchRegistrado(auth);
  const motivoIndisponivel = (card: TarefaAutomatica) =>
    card === PAGAMENTO_AUTOMATICO && !provedorDeTeste ? 'Só no modo rápido (provedor de teste).' : undefined;

  return (
    <section className="crud-secao">
      <h2 className="titulo-secao mb-2">
        Tarefas automáticas{' '}
        <Tooltip texto="O que o sistema faz sozinho de tempos em tempos. O interruptor liga ou desliga a tarefa agendada (é o parâmetro de Parâmetros do Sistema); Rodar agora faz na hora, ligada ou não." />
      </h2>
      <CardsTarefasAutomaticas
        authFetch={authFetch}
        cards={cards}
        intervalosMinutos={intervalosMinutos}
        motivoIndisponivel={motivoIndisponivel}
        aoErro={aoErro}
        acao={(card) => (
          <button
            type="button"
            className="btn btn-secondary btn-pequeno"
            title={motivoIndisponivel(card)}
            disabled={rodando !== null || motivoIndisponivel(card) !== undefined}
            onClick={() => aoRodar(card)}
          >
            <i className={`fa-solid ${rodando === card.tarefa ? 'fa-spinner fa-spin' : 'fa-play'}`} aria-hidden="true"></i> Rodar agora
          </button>
        )}
      />
    </section>
  );
}
