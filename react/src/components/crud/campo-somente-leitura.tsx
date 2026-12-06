import { textoSeguro } from '../../services/constant/util/formatacao.util';

// Dado que aparece no formulário mas não se altera (o e-mail em Alterar Usuário, por exemplo).
interface CampoSomenteLeituraProps {
  rotulo: string;
  valor?: unknown;
}

export function CampoSomenteLeitura({ rotulo, valor }: CampoSomenteLeituraProps) {
  return (
    <div>
      <span className="rotulo-campo">{rotulo}</span>
      {/* break-words: sem isso, um valor sem espaço nenhum (e-mail, token) não tem onde quebrar linha
          sozinho e estica o card na horizontal (e-mail comprido saindo para fora do card "Auditoria", coluna
          lateral estreita). */}
      <p className="paragrafo enfase texto-forte break-words">{textoSeguro(valor)}</p>
    </div>
  );
}
