import { useEffect, useState, type ReactNode } from 'react';
import { Interruptor } from '../../components/input/interruptor';
import { useToast } from '../../components/layout/toast/use-toast';
import { configuracoesApi } from '../../services/11-configuracoes/api/configuracoes.api';
import { TAREFAS_DO_SISTEMA, type TarefaAutomatica } from '../../services/11-configuracoes/constants/tarefas-automaticas.constants';
import type { AuthFetch } from '../../services/3-auth/type/auth.type';
import type { ConfiguracoesResponse } from '../../services/11-configuracoes/type/configuracoes.type';

interface CardsTarefasAutomaticasProps {
  authFetch: AuthFetch;
  cards: TarefaAutomatica[];
  // De quantos em quantos minutos cada tarefa roda, pela chave do interruptor (vem do Nest).
  intervalosMinutos: Partial<Record<string, number>>;
  // Por que o interruptor deste card não pode mudar agora (fica apagado, com o motivo na dica).
  motivoIndisponivel?: (card: TarefaAutomatica) => string | undefined;
  // O que vai no rodapé do card: o "Rodar agora" do Campo de Testes.
  acao?: (card: TarefaAutomatica) => ReactNode;
  aoErro: (erro: unknown) => void;
}

// Os cards das tarefas automáticas (Dashboard > Regras do Negócio, T5 e T6). O interruptor muda o PARÂMETRO de verdade
// (o mesmo de Parâmetros do Sistema): desligada, a execução agendada pula a vez.
export function CardsTarefasAutomaticas({ authFetch, cards, intervalosMinutos, motivoIndisponivel, acao, aoErro }: CardsTarefasAutomaticasProps) {
  const { mostrar } = useToast();
  const [parametros, setParametros] = useState<Record<string, ConfiguracoesResponse> | null>(null);
  const [mudando, setMudando] = useState<string | null>(null);

  useEffect(() => {
    configuracoesApi
      .listar(authFetch)
      .then((lista) => setParametros(Object.fromEntries(lista.filter((p) => p.idUsuario === null).map((p) => [p.chave, p]))))
      .catch(aoErro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alternar = async (card: TarefaAutomatica, parametro: ConfiguracoesResponse) => {
    setMudando(card.chave);
    try {
      const novo = parametro.valor === 'true' ? 'false' : 'true';
      const salvo = await configuracoesApi.atualizar(authFetch, parametro.idConfig, { valor: novo });
      setParametros((atuais) => ({ ...atuais, [card.chave]: salvo }));
      mostrar(`${card.rotulo}: ${novo === 'true' ? 'ligada' : 'desligada'}.`);
    } catch (erro) {
      aoErro(erro);
    } finally {
      setMudando(null);
    }
  };

  // Cada card reserva o espaço do maior título e do maior texto, para todos terem a mesma altura.
  const reservam = [...new Set([...TAREFAS_DO_SISTEMA, ...cards])];

  // A mesma grade em toda tela, com qualquer número de cards: um card sozinho (T6) tem a largura de um da T5.
  return (
    <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map((card) => {
        const parametro = parametros?.[card.chave];
        const indisponivel =
          motivoIndisponivel?.(card) ??
          (parametros && !parametro ? 'O parâmetro ainda não existe neste banco.' : undefined);
        return (
          <div key={card.chave} className="cartao-painel p-4 flex flex-col gap-3">
            {/* Título e texto reservam o espaço do mais longo de todos os cards (os outros, invisíveis, na mesma
                célula): todo card tem a mesma altura. */}
            <div className="camadas">
              {reservam.map((outro) => (
                <span key={outro.chave} className="paragrafo enfase flex items-center gap-2 invisible" aria-hidden="true">
                  <i className={`fa-solid ${outro.icone}`}></i> {outro.rotulo}
                </span>
              ))}
              <span className="paragrafo enfase texto-forte flex items-center gap-2">
                <i className={`fa-solid ${card.icone}`} aria-hidden="true"></i> {card.rotulo}
              </span>
            </div>
            <div className="camadas flex-1">
              {reservam.map((outro) => (
                <p key={outro.chave} className="legenda invisible" aria-hidden="true">
                  {outro.dica}
                </p>
              ))}
              <p className="legenda texto-fraco">{card.dica}</p>
            </div>
            {intervalosMinutos[card.chave] !== undefined && (
              <span className="legenda enfase texto-padrao flex items-center gap-2">
                <i className="fa-regular fa-clock" aria-hidden="true"></i>
                {intervalosMinutos[card.chave] === 1 ? 'A cada 1 minuto' : `A cada ${intervalosMinutos[card.chave]} minutos`}
              </span>
            )}
            <Interruptor
              rotulo={card.rotulo}
              ligado={parametro?.valor === 'true'}
              indisponivel={indisponivel ?? (parametros ? undefined : 'Carregando...')}
              ocupado={mudando === card.chave}
              aoAlternar={() => parametro && void alternar(card, parametro)}
            />
            {acao?.(card)}
          </div>
        );
      })}
    </div>
  );
}
