// Erro no topo de formulário ou modal (o ModalFicha já o mostra pela prop erro). role="alert", porque nessa tela
// o aviso flutuante não aparece; data-mensagem-erro é para o useErroToast rolar até ele.
export function MensagemErro({
  texto,
  className = 'paragrafo enfase texto-erro text-center',
}: {
  texto?: string | null;
  className?: string;
}) {
  if (!texto) return null;
  return (
    <p role="alert" data-mensagem-erro className={className}>
      {texto}
    </p>
  );
}
