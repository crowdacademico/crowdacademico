import { useId, type ReactNode } from 'react';

// Rótulo + campo + erro ou dica, com aria-invalid e aria-describedby. O erro pode ser local ou do servidor
// (errosCampo do useErroToast). O campo vem por children, recebendo atributos e classeErro.
export interface CampoRenderizado {
  atributos: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string; 'aria-required'?: true };
  classeErro: string;
}

interface CampoProps {
  rotulo: ReactNode;
  dica?: ReactNode;
  // Texto, ou conteúdo com link (ex.: "Já existe conta com este e-mail. Entrar"). Vazio/false/null = sem erro.
  erro?: ReactNode;
  className?: string;
  // Campo obrigatório num formulário que também tem campos opcionais: o "*" depois do rótulo (escondido do leitor de
  // tela, que ouve "obrigatório" pelo aria-required do campo). Sem legenda "* indica campo obrigatório".
  // Formulário em que TUDO é obrigatório (login, trocar senha) não marca: o asterisco em todos só polui.
  obrigatorio?: boolean;
  children: (campo: CampoRenderizado) => ReactNode;
}

export function Campo({ rotulo, dica, erro, className, obrigatorio = false, children }: CampoProps) {
  const id = useId();
  const idMensagem = useId();
  const temErro = Boolean(erro);
  const temMensagem = temErro || Boolean(dica);

  return (
    <div className={className}>
      <label htmlFor={id} className="rotulo-campo">
        {rotulo}
        {/* WCAG 3.3.2; a cor é o token de erro, igual nos dois temas. */}
        {obrigatorio && <span className="texto-erro ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children({
        atributos: {
          id,
          'aria-invalid': temErro,
          ...(temMensagem ? { 'aria-describedby': idMensagem } : {}),
          ...(obrigatorio ? { 'aria-required': true as const } : {}),
        },
        classeErro: temErro ? ' borda-erro' : '',
      })}
      {temErro ? (
        <p id={idMensagem} className="legenda enfase erro-campo">
          {erro}
        </p>
      ) : (
        dica && (
          <p id={idMensagem} className="legenda texto-fraco mt-1">
            {dica}
          </p>
        )
      )}
    </div>
  );
}
