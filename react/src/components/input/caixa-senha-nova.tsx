import type { CampoRenderizado } from './campo';
import { BotaoMostrarSenha } from './botao-mostrar-senha';
import { MedidorSenha } from './medidor-senha';

interface CaixaSenhaNovaProps extends CampoRenderizado {
  valor: string;
  aoMudar: (valor: string) => void;
  mostrando: boolean;
  aoAlternarMostrar: () => void;
  placeholder?: string;
  aoSair?: () => void;
}

// A caixa da senha nova (Cadastro, Minha Conta e Redefinir senha), com o olho e o medidor de força. Vai dentro de um
// <Campo>, que dá o rótulo e o erro; a caixa "Confirmar" fica em quem usa, que guarda também o estado do olho.
export function CaixaSenhaNova({
  atributos,
  classeErro,
  valor,
  aoMudar,
  mostrando,
  aoAlternarMostrar,
  placeholder,
  aoSair,
}: CaixaSenhaNovaProps) {
  return (
    <>
      <div className="relative">
        <input
          {...atributos}
          type={mostrando ? 'text' : 'password'}
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          onBlur={aoSair}
          className={'input-padrao pr-10' + classeErro}
          placeholder={placeholder}
          autoComplete="new-password"
        />
        <BotaoMostrarSenha mostrando={mostrando} aoAlternar={aoAlternarMostrar} />
      </div>
      <MedidorSenha senha={valor} />
    </>
  );
}
