import { useCallback, useState } from 'react';
import { useToast } from './use-toast';
import { ErroHttp } from '../../../services/constant/api/http.util';
import { traduzirErro } from '../../../services/constant/api/traduzir-erro.util';

interface OpcoesErroToast {
  // A tela mostra o próprio erro (texto vermelho com MensagemErro, ou embaixo do campo): o aviso flutuante não
  // aparece, para a mesma frase não sair duas vezes. Em vez dele, a tela rola até o erro (e põe o cursor no campo,
  // quando o erro é de um campo). Sem nada visível para mostrar, cai no aviso flutuante: o erro nunca fica escondido.
  mostraTexto?: boolean;
}

// reportarErro(erro) põe o texto em erro e mostra o aviso flutuante. Com formulário (mostraTexto), o erro fica
// junto de onde se corrige; erro por campo vai para errosCampo, e limparErroCampo apaga quando a pessoa digita.
export function useErroToast({ mostraTexto = false }: OpcoesErroToast = {}) {
  const [erro, setErro] = useState('');
  const [errosCampo, setErrosCampo] = useState<Record<string, string>>({});
  const { mostrar } = useToast();

  // useCallback: as telas põem reportarErro nas dependências do useEffect que busca dados; recriada a cada render, ela
  // faria o efeito buscar de novo a cada resposta, sem parar.
  const reportarErro = useCallback((erroRequisicao: unknown): string => {
    const mensagem = traduzirErro(erroRequisicao);
    const campos = erroRequisicao instanceof ErroHttp ? erroRequisicao.campos : undefined;
    const porCampo = Object.fromEntries(
      Object.entries(campos ?? {}).flatMap(([campo, mensagens]) => (mensagens[0] ? [[campo, mensagens[0]]] : [])),
    );
    setErrosCampo(porCampo);
    setErro(Object.keys(porCampo).length > 0 ? '' : mensagem);
    if (mostraTexto) {
      levarAoErro(() => mostrar(mensagem, undefined, 'erro'));
    } else {
      mostrar(mensagem, undefined, 'erro');
    }
    return mensagem;
  }, [mostraTexto, mostrar]);

  const limparErro = useCallback(() => {
    setErro('');
    setErrosCampo({});
  }, []);

  const limparErroCampo = useCallback((campo: string) => {
    setErrosCampo((atuais) => {
      if (!(campo in atuais)) {
        return atuais;
      }
      const restantes = { ...atuais };
      delete restantes[campo];
      return restantes;
    });
  }, []);

  return { erro, reportarErro, limparErro, setErro, errosCampo, limparErroCampo };
}

// Depois do render que desenha o erro: o primeiro campo marcado (ou o texto vermelho) dentro do modal aberto, ou da
// página. Numa janela longa, o erro podia estar fora da vista; o aviso flutuante garantia que ele aparecia, e agora
// é a rolagem que garante.
function levarAoErro(semNadaVisivel: () => void) {
  requestAnimationFrame(() => {
    const dialogos = document.querySelectorAll('[role="dialog"]');
    const escopo = dialogos.length > 0 ? dialogos[dialogos.length - 1] : document;
    const campo = escopo.querySelector<HTMLElement>('[aria-invalid="true"]');
    const alvo = campo ?? escopo.querySelector<HTMLElement>('[data-mensagem-erro]');
    if (!alvo) {
      semNadaVisivel();
      return;
    }
    alvo.scrollIntoView({ block: 'center', behavior: 'smooth' });
    campo?.focus({ preventScroll: true });
  });
}
