import { useEffect, useState } from 'react';
import type { AuthFetch } from '../../3-auth/type/auth.type';
import { contribuicaoPublicaApi } from '../api/contribuicao-publica.api';
import type { StatusContribuicao } from '../../constant/type/enums-do-banco.gerado';
import type { ApoioEmAndamento } from '../util/apoio-em-andamento.util';

// A situação do apoio, consultada a cada 15 s enquanto o pagamento não chega. Quem confirma é o aviso do Asaas (webhook);
// a tela só mostra. Usado pelo modal Apoiar (depois de gerar o Pix) e por /apoio-confirmado.
export function useSituacaoApoio(authFetch: AuthFetch, apoio: ApoioEmAndamento | null) {
  const [status, setStatus] = useState<StatusContribuicao>('pendente');
  const [erro, setErro] = useState<string | null>(null);
  // Muda para consultar já, sem esperar os 15 s (o botão "Simular pagamento" do sandbox).
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    if (!apoio) return;
    let ativo = true;
    let espera: number | undefined;
    const consultar = async () => {
      try {
        const resultado = await contribuicaoPublicaApi.buscar(authFetch, apoio.idContribuicao, apoio.tokenSessao);
        if (!ativo) return;
        setStatus(resultado.status);
        setErro(null);
        if (resultado.status === 'pendente') espera = window.setTimeout(() => void consultar(), 15_000);
      } catch (falha: unknown) {
        if (!ativo) return;
        setErro(falha instanceof Error ? falha.message : 'Não foi possível consultar a situação do pagamento.');
        espera = window.setTimeout(() => void consultar(), 15_000);
      }
    };
    void consultar();
    return () => {
      ativo = false;
      if (espera !== undefined) window.clearTimeout(espera);
    };
  }, [authFetch, apoio, rodada]);

  return { status, erro, consultarAgora: () => setRodada((n) => n + 1) };
}
